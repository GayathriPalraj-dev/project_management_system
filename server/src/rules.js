const { AppError } = require("./utils");
const transitions = {
  TODO: ["IN_PROGRESS"],
  IN_PROGRESS: ["TODO", "REVIEW"],
  REVIEW: ["IN_PROGRESS", "COMPLETED"],
  COMPLETED: [],
};
function assertTransition(from, to, role) {
  if (from === to) return;
  if (role === "ADMIN") return;
  if (!transitions[from]?.includes(to))
    throw new AppError(400, `Invalid status transition: ${from} → ${to}`);
}
function assertProjectMember(project, userId) {
  if (!project.members.some((id) => id.toString() === userId.toString()))
    throw new AppError(400, "Tasks can only be assigned to project members");
}
module.exports = { transitions, assertTransition, assertProjectMember };
