const test = require("node:test");
const assert = require("node:assert/strict");
const { assertTransition, assertProjectMember } = require("../src/rules");
test("allows valid employee workflow transitions", () =>
  assert.doesNotThrow(() =>
    assertTransition("IN_PROGRESS", "REVIEW", "EMPLOYEE"),
  ));
test("rejects skipping review", () =>
  assert.throws(
    () => assertTransition("IN_PROGRESS", "COMPLETED", "EMPLOYEE"),
    /Invalid status transition/,
  ));
test("completed tasks cannot be reopened by employees", () =>
  assert.throws(() =>
    assertTransition("COMPLETED", "IN_PROGRESS", "EMPLOYEE"),
  ));
test("admin may override a transition", () =>
  assert.doesNotThrow(() => assertTransition("COMPLETED", "TODO", "ADMIN")));
test("assignment requires project membership", () => {
  const project = { members: [{ toString: () => "member-1" }] };
  assert.doesNotThrow(() => assertProjectMember(project, "member-1"));
  assert.throws(
    () => assertProjectMember(project, "outsider"),
    /project members/,
  );
});
