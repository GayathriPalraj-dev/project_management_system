const jwt = require("jsonwebtoken");
const config = require("./config");
const { User } = require("./models");
const { AppError, asyncHandler } = require("./utils");
const signToken = (user) =>
  jwt.sign({ sub: user.id, role: user.role }, config.jwtSecret, {
    expiresIn: config.jwtExpiresIn,
  });
const authenticate = asyncHandler(async (req, res, next) => {
  const raw = req.headers.authorization;
  if (!raw?.startsWith("Bearer "))
    throw new AppError(401, "Authentication required");
  let payload;
  try {
    payload = jwt.verify(raw.slice(7), config.jwtSecret);
  } catch {
    throw new AppError(401, "Invalid or expired token");
  }
  const user = await User.findById(payload.sub);
  if (!user?.active) throw new AppError(401, "Account unavailable");
  req.user = user;
  next();
});
const authorize =
  (...roles) =>
  (req, res, next) =>
    roles.includes(req.user.role)
      ? next()
      : next(new AppError(403, "You do not have permission for this action"));
module.exports = { signToken, authenticate, authorize };
