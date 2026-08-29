const { ZodError } = require("zod");
class AppError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}
const asyncHandler = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);
const parseListQuery = (query, allowedSort, defaultSort = "-createdAt") => {
  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(query.limit) || 10));
  const sort = allowedSort.includes(String(query.sort || "").replace(/^-/, ""))
    ? query.sort
    : defaultSort;
  return { page, limit, skip: (page - 1) * limit, sort };
};
const errorHandler = (err, req, res, next) => {
  if (err instanceof ZodError)
    return res
      .status(400)
      .json({ message: "Validation failed", errors: err.flatten() });
  if (err.code === 11000)
    return res
      .status(409)
      .json({ message: "A record with that value already exists" });
  if (err.name === "CastError")
    return res.status(400).json({ message: "Invalid identifier" });
  const status = err.status || 500;
  if (status === 500) console.error(err);
  res
    .status(status)
    .json({ message: status === 500 ? "Internal server error" : err.message });
};
module.exports = { AppError, asyncHandler, parseListQuery, errorHandler };
