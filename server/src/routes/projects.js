const router = require("express").Router();
const { z } = require("zod");
const { Project, Task, Audit, User } = require("../models");
const { authenticate, authorize } = require("../auth");
const { AppError, asyncHandler, parseListQuery } = require("../utils");
router.use(authenticate);
const fields = {
  name: z.string().min(2).max(120),
  description: z.string().max(2000).optional(),
  startDate: z.coerce.date(),
  deadline: z.coerce.date(),
  status: z.enum(["PLANNING", "ACTIVE", "ON_HOLD", "COMPLETED"]).optional(),
  members: z.array(z.string()).optional(),
  manager: z.string().optional(),
};
const schema = z
  .object(fields)
  .refine((x) => x.deadline >= x.startDate, {
    message: "Deadline must be after start date",
    path: ["deadline"],
  });
const updateSchema = z
  .object(fields)
  .partial()
  .refine((x) => !x.startDate || !x.deadline || x.deadline >= x.startDate, {
    message: "Deadline must be after start date",
    path: ["deadline"],
  });
router.get(
  "/",
  asyncHandler(async (req, res) => {
    const { page, limit, skip, sort } = parseListQuery(req.query, [
      "name",
      "status",
      "startDate",
      "deadline",
      "createdAt",
    ]);
    const filter = {};
    if (req.user.role === "EMPLOYEE") filter.members = req.user.id;
    else if (req.user.role === "MANAGER")
      filter.$or = [{ manager: req.user.id }, { members: req.user.id }];
    if (req.query.status) filter.status = req.query.status;
    if (req.query.search) filter.$text = { $search: req.query.search };
    if (req.query.from || req.query.to)
      filter.deadline = {
        ...(req.query.from && { $gte: new Date(req.query.from) }),
        ...(req.query.to && { $lte: new Date(req.query.to) }),
      };
    const [projects, total] = await Promise.all([
      Project.find(filter)
        .populate("manager members", "name email role")
        .sort(sort)
        .skip(skip)
        .limit(limit),
      Project.countDocuments(filter),
    ]);
    res.json({
      data: projects,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    });
  }),
);
router.post(
  "/",
  authorize("ADMIN", "MANAGER"),
  asyncHandler(async (req, res) => {
    const body = schema.parse(req.body);
    const managerId =
      req.user.role === "ADMIN" && body.manager ? body.manager : req.user.id;
    const manager = await User.findOne({
      _id: managerId,
      active: true,
      role: { $in: ["ADMIN", "MANAGER"] },
    });
    if (!manager)
      throw new AppError(
        400,
        "Project manager must have an Admin or Manager role",
      );
    const members = [
      ...new Set([...(body.members || []), managerId.toString()]),
    ];
    const project = await Project.create({
      ...body,
      members,
      manager: managerId,
    });
    await Audit.create({
      user: req.user.id,
      action: "CREATED",
      entityType: "PROJECT",
      entity: project.id,
      project: project.id,
      newValue: project.toObject(),
    });
    res.status(201).json({ project });
  }),
);
router.get(
  "/:id",
  asyncHandler(async (req, res) => {
    const project = await Project.findById(req.params.id).populate(
      "manager members",
      "name email role",
    );
    if (!project) throw new AppError(404, "Project not found");
    const allowed =
      req.user.role === "ADMIN" ||
      project.manager.id === req.user.id ||
      project.members.some((x) => x.id === req.user.id);
    if (!allowed) throw new AppError(403, "Project access denied");
    const [taskCount, completed, activity] = await Promise.all([
      Task.countDocuments({ project: project.id }),
      Task.countDocuments({ project: project.id, status: "COMPLETED" }),
      Audit.find({ project: project.id })
        .populate("user", "name")
        .sort("-createdAt")
        .limit(50),
    ]);
    res.json({
      project,
      progress: taskCount ? Math.round((completed / taskCount) * 100) : 0,
      activity,
    });
  }),
);
router.patch(
  "/:id",
  authorize("ADMIN", "MANAGER"),
  asyncHandler(async (req, res) => {
    const project = await Project.findById(req.params.id);
    if (!project) throw new AppError(404, "Project not found");
    if (req.user.role !== "ADMIN" && project.manager.toString() !== req.user.id)
      throw new AppError(403, "Only the project manager can edit it");
    const body = updateSchema.parse(req.body);
    if (body.manager && req.user.role !== "ADMIN")
      throw new AppError(403, "Only an Admin can change the project manager");
    if (body.manager) {
      const manager = await User.findOne({
        _id: body.manager,
        active: true,
        role: { $in: ["ADMIN", "MANAGER"] },
      });
      if (!manager)
        throw new AppError(
          400,
          "Project manager must have an Admin or Manager role",
        );
      body.members = [
        ...new Set([
          ...(body.members || project.members.map(String)),
          body.manager,
        ]),
      ];
    }
    const nextStart = body.startDate || project.startDate,
      nextDeadline = body.deadline || project.deadline;
    if (nextDeadline < nextStart)
      throw new AppError(400, "Deadline must be after start date");
    const before = project.toObject();
    Object.assign(project, body);
    await project.save();
    await Audit.create({
      user: req.user.id,
      action: "UPDATED",
      entityType: "PROJECT",
      entity: project.id,
      project: project.id,
      previousValue: before,
      newValue: project.toObject(),
    });
    res.json({ project });
  }),
);
module.exports = router;
