const router = require('express').Router(); const bcrypt = require('bcryptjs'); const { z } = require('zod');
const { User } = require('../models'); const { signToken, authenticate, authorize } = require('../auth'); const { AppError, asyncHandler } = require('../utils');
const credentials = z.object({ email: z.string().email(), password: z.string().min(8).max(72) });
router.post('/register', asyncHandler(async (req, res) => {
  const body = credentials.extend({ name: z.string().min(2).max(80) }).parse(req.body);
  const count = await User.countDocuments();
  const user = await User.create({ name: body.name, email: body.email, passwordHash: await bcrypt.hash(body.password, 12), role: count === 0 ? 'ADMIN' : 'EMPLOYEE' });
  res.status(201).json({ token: signToken(user), user: { id: user.id, name: user.name, email: user.email, role: user.role } });
}));
router.post('/login', asyncHandler(async (req, res) => {
  const body = credentials.parse(req.body); const user = await User.findOne({ email: body.email.toLowerCase() }).select('+passwordHash');
  if (!user || !await bcrypt.compare(body.password, user.passwordHash)) throw new AppError(401, 'Invalid email or password');
  res.json({ token: signToken(user), user: { id: user.id, name: user.name, email: user.email, role: user.role } });
}));
router.get('/me', authenticate, (req, res) => res.json({ user: req.user }));
router.get('/users', authenticate, asyncHandler(async (req, res) => res.json({ users: await User.find({ active: true }).select('name email role').sort('name') })));
router.patch('/users/:id/role', authenticate, authorize('ADMIN'), asyncHandler(async (req, res) => {
  const { role } = z.object({ role: z.enum(['ADMIN','MANAGER','EMPLOYEE']) }).parse(req.body);
  const user = await User.findByIdAndUpdate(req.params.id, { role }, { new: true, runValidators: true }); if (!user) throw new AppError(404, 'User not found'); res.json({ user });
}));
module.exports = router;
