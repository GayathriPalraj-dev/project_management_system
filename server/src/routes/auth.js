const router = require("express").Router();
const bcrypt = require("bcryptjs");
const { z } = require("zod");
const { User } = require("../models");
const { signToken, authenticate, authorize } = require("../auth");
const { AppError, asyncHandler } = require("../utils");
const credentials = z.object({
  email: z.string().email(),
  password: z.string().min(8).max(72),
});
router.post(
  "/register",
  asyncHandler(async (req, res) => {
    const body = credentials
      .extend({ name: z.string().min(2).max(80) })
      .parse(req.body);
    const count = await User.countDocuments();
    const user = await User.create({
      name: body.name,
      email: body.email,
      passwordHash: await bcrypt.hash(body.password, 12),
      role: count === 0 ? "ADMIN" : "EMPLOYEE",
    });
    res
      .status(201)
      .json({
        token: signToken(user),
        user: {
          id: user.id,
          _id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
        },
      });
  }),
);
router.post(
  "/login",
  asyncHandler(async (req, res) => {
    const body = credentials.parse(req.body);
    const user = await User.findOne({ email: body.email.toLowerCase() }).select(
      "+passwordHash",
    );
    if (!user || !(await bcrypt.compare(body.password, user.passwordHash)))
      throw new AppError(401, "Invalid email or password");
    res.json({
      token: signToken(user),
      user: {
        id: user.id,
        _id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
    });
  }),
);
router.get("/me", authenticate, (req, res) => res.json({ user: req.user }));
router.get(
  "/users",
  authenticate,
  asyncHandler(async (req, res) =>
    res.json({
      users: await User.find({ active: true })
        .select("name email role")
        .sort("name"),
    }),
  ),
);
router.patch(
  "/users/:id/role",
  authenticate,
  authorize("ADMIN"),
  asyncHandler(async (req, res) => {
    const { role } = z
      .object({ role: z.enum(["ADMIN", "MANAGER", "EMPLOYEE"]) })
      .parse(req.body);
    const target = await User.findById(req.params.id);
    if (!target) throw new AppError(404, "User not found");
    if (target.id === req.user.id && role !== "ADMIN")
      throw new AppError(400, "You cannot remove your own Admin role");
    if (
      target.role === "ADMIN" &&
      role !== "ADMIN" &&
      (await User.countDocuments({ role: "ADMIN", active: true })) <= 1
    )
      throw new AppError(
        400,
        "The system must always have at least one active Admin",
      );
    target.role = role;
    await target.save();
    res.json({ user: target });
  }),
);
module.exports = router;
