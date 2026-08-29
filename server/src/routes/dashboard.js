const router = require("express").Router();
const mongoose = require("mongoose");
const { Project, Task, User } = require("../models");
const { authenticate } = require("../auth");
const { asyncHandler } = require("../utils");
router.get(
  "/",
  authenticate,
  asyncHandler(async (req, res) => {
    const projectFilter =
      req.user.role === "ADMIN"
        ? {}
        : req.user.role === "MANAGER"
          ? { $or: [{ manager: req.user.id }, { members: req.user.id }] }
          : { members: req.user.id };
    const projects = await Project.find(projectFilter).select("_id status");
    const projectIds = projects.map((p) => p._id);
    const taskFilter =
      req.user.role === "EMPLOYEE"
        ? { assignee: req.user.id }
        : { project: { $in: projectIds } };
    const now = new Date();
    const [taskStats, workload, progress] = await Promise.all([
      Task.aggregate([
        { $match: taskFilter },
        {
          $group: {
            _id: null,
            total: { $sum: 1 },
            pending: {
              $sum: { $cond: [{ $ne: ["$status", "COMPLETED"] }, 1, 0] },
            },
            overdue: {
              $sum: {
                $cond: [
                  {
                    $and: [
                      { $ne: ["$status", "COMPLETED"] },
                      { $lt: ["$dueDate", now] },
                    ],
                  },
                  1,
                  0,
                ],
              },
            },
          },
        },
      ]),
      Task.aggregate([
        {
          $match: {
            project: { $in: projectIds },
            status: { $ne: "COMPLETED" },
          },
        },
        {
          $group: {
            _id: "$assignee",
            tasks: { $sum: 1 },
            critical: {
              $sum: { $cond: [{ $eq: ["$priority", "CRITICAL"] }, 1, 0] },
            },
          },
        },
        {
          $lookup: {
            from: "users",
            localField: "_id",
            foreignField: "_id",
            as: "user",
          },
        },
        { $unwind: "$user" },
        { $project: { name: "$user.name", tasks: 1, critical: 1 } },
        { $sort: { tasks: -1 } },
      ]),
      Task.aggregate([
        { $match: { project: { $in: projectIds } } },
        {
          $group: {
            _id: "$project",
            total: { $sum: 1 },
            completed: {
              $sum: { $cond: [{ $eq: ["$status", "COMPLETED"] }, 1, 0] },
            },
          },
        },
        {
          $lookup: {
            from: "projects",
            localField: "_id",
            foreignField: "_id",
            as: "project",
          },
        },
        { $unwind: "$project" },
        {
          $project: {
            name: "$project.name",
            progress: {
              $cond: [
                { $eq: ["$total", 0] },
                0,
                {
                  $round: [
                    { $multiply: [{ $divide: ["$completed", "$total"] }, 100] },
                    0,
                  ],
                },
              ],
            },
          },
        },
      ]),
    ]);
    res.json({
      projects: {
        total: projects.length,
        active: projects.filter((p) => p.status === "ACTIVE").length,
        completed: projects.filter((p) => p.status === "COMPLETED").length,
      },
      tasks: taskStats[0] || { total: 0, pending: 0, overdue: 0 },
      workload,
      progress,
    });
  }),
);
module.exports = router;
