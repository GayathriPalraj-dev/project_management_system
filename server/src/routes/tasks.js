const router = require("express").Router();
const { z } = require("zod");
const { Task, Project, Audit, User } = require("../models");
const { authenticate, authorize } = require("../auth");
const { AppError, asyncHandler, parseListQuery } = require("../utils");
const { assertTransition, assertProjectMember } = require("../rules");
router.use(authenticate);
const createSchema = z.object({
  project: z.string(),
  title: z.string().min(2).max(160),
  description: z.string().max(3000).optional().default(""),
  priority: z.enum(["LOW", "MEDIUM", "HIGH", "CRITICAL"]).default("MEDIUM"),
  assignee: z.string(),
  dueDate: z.coerce.date(),
});
router.get(
  "/",
  asyncHandler(async (req, res) => {
    const { page, limit, skip, sort } = parseListQuery(req.query, [
      "title",
      "status",
      "priority",
      "dueDate",
      "createdAt",
    ]);
    const filter = {};
    if (req.user.role === "EMPLOYEE") filter.assignee = req.user.id;
    if (req.query.project) filter.project = req.query.project;
    if (req.query.assignee && req.user.role !== "EMPLOYEE")
      filter.assignee = req.query.assignee;
    if (req.query.status) filter.status = req.query.status;
    if (req.query.priority) filter.priority = req.query.priority;
    if (req.query.search) filter.$text = { $search: req.query.search };
    if (req.query.overdue === "true")
      ((filter.dueDate = { $lt: new Date() }),
        (filter.status = { $ne: "COMPLETED" }));
    if (req.query.from || req.query.to)
      filter.dueDate = {
        ...(req.query.from && { $gte: new Date(req.query.from) }),
        ...(req.query.to && { $lte: new Date(req.query.to) }),
      };
    const [data, total] = await Promise.all([
      Task.find(filter)
        .populate("project", "name members manager")
        .populate("assignee", "name email")
        .sort(sort)
        .skip(skip)
        .limit(limit),
      Task.countDocuments(filter),
    ]);
    const visible =
      req.user.role === "ADMIN"
        ? data
        : data.filter(
            (t) =>
              req.user.role === "EMPLOYEE" ||
              t.project.manager.toString() === req.user.id ||
              t.project.members.some((x) => x.toString() === req.user.id),
          );
    res.json({
      data: visible.map((t) => ({
        ...t.toObject(),
        overdue: t.status !== "COMPLETED" && t.dueDate < new Date(),
      })),
      pagination: {
        page,
        limit,
        total:
          req.user.role === "ADMIN" || req.user.role === "EMPLOYEE"
            ? total
            : visible.length,
        pages: Math.ceil(total / limit),
      },
    });
  }),
);
router.post(
  "/",
  authorize("ADMIN", "MANAGER"),
  asyncHandler(async (req, res) => {
    const body = createSchema.parse(req.body);
    const project = await Project.findById(body.project);
    if (!project) throw new AppError(404, "Project not found");
    if (req.user.role !== "ADMIN" && project.manager.toString() !== req.user.id)
      throw new AppError(403, "Only the project manager can create tasks");
    assertProjectMember(project, body.assignee);
    const assignee = await User.findOne({
      _id: body.assignee,
      role: "EMPLOYEE",
      active: true,
    });
    if (!assignee)
      throw new AppError(400, "Tasks can only be assigned to active Employees");
    const task = await Task.create({ ...body, createdBy: req.user.id });
    await Audit.create({
      user: req.user.id,
      action: "CREATED",
      entityType: "TASK",
      entity: task.id,
      project: project.id,
      newValue: task.toObject(),
    });
    res.status(201).json({ task });
  }),
);
router.get(
  "/:id",
  asyncHandler(async (req, res) => {
    const task = await Task.findById(req.params.id)
      .populate("project")
      .populate("assignee", "name email")
      .populate("comments.user", "name");
    if (!task) throw new AppError(404, "Task not found");
    const p = task.project,
      allowed =
        req.user.role === "ADMIN" ||
        p.manager.toString() === req.user.id ||
        p.members.some((x) => x.toString() === req.user.id);
    if (!allowed) throw new AppError(403, "Task access denied");
    const activity = await Audit.find({ entity: task.id })
      .populate("user", "name")
      .sort("-createdAt");
    res.json({
      task: {
        ...task.toObject(),
        overdue: task.status !== "COMPLETED" && task.dueDate < new Date(),
      },
      activity,
    });
  }),
);
router.patch(
  "/:id",
  asyncHandler(async (req, res) => {
    const task = await Task.findById(req.params.id);
    if (!task) throw new AppError(404, "Task not found");
    const project = await Project.findById(task.project);
    const isManager =
      req.user.role === "ADMIN" ||
      (req.user.role === "MANAGER" &&
        project.manager.toString() === req.user.id);
    const isAssignee = task.assignee.toString() === req.user.id;
    if (!isManager && !isAssignee)
      throw new AppError(403, "You cannot update this task");
    const allowed = isManager
      ? ["title", "description", "priority", "status", "assignee", "dueDate"]
      : ["status"];
    const changes = Object.fromEntries(
      Object.entries(req.body).filter(([k]) => allowed.includes(k)),
    );
    if (changes.status)
      assertTransition(task.status, changes.status, req.user.role);
    if (changes.assignee) {
      assertProjectMember(project, changes.assignee);
      const assignee = await User.findOne({
        _id: changes.assignee,
        role: "EMPLOYEE",
        active: true,
      });
      if (!assignee)
        throw new AppError(
          400,
          "Tasks can only be assigned to active Employees",
        );
    }
    for (const [field, value] of Object.entries(changes)) {
      const old = task[field];
      task[field] = value;
      await Audit.create({
        user: req.user.id,
        action: "CHANGED",
        entityType: "TASK",
        entity: task.id,
        project: project.id,
        field,
        previousValue: old,
        newValue: value,
      });
    }
    await task.save();
    res.json({ task });
  }),
);
router.post(
  "/:id/comments",
  asyncHandler(async (req, res) => {
    const { body } = z
      .object({ body: z.string().min(1).max(2000) })
      .parse(req.body);
    const task = await Task.findById(req.params.id);
    if (!task) throw new AppError(404, "Task not found");
    const project = await Project.findById(task.project);
    if (
      req.user.role !== "ADMIN" &&
      project.manager.toString() !== req.user.id &&
      !project.members.some((x) => x.toString() === req.user.id)
    )
      throw new AppError(403, "Task access denied");
    task.comments.push({ user: req.user.id, body });
    await task.save();
    await Audit.create({
      user: req.user.id,
      action: "COMMENTED",
      entityType: "TASK",
      entity: task.id,
      project: project.id,
      newValue: body,
    });
    res.status(201).json({ comments: task.comments });
  }),
);
module.exports = router;
