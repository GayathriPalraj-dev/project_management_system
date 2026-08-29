const test = require("node:test");
const assert = require("node:assert/strict");
const jwt = require("jsonwebtoken");
const { authorize } = require("../src/auth");
test("JWT round trip retains identity and role", () => {
  const token = jwt.sign({ sub: "abc", role: "MANAGER" }, "test-secret");
  const payload = jwt.verify(token, "test-secret");
  assert.equal(payload.sub, "abc");
  assert.equal(payload.role, "MANAGER");
  assert.equal(typeof payload.iat, "number");
});
test("authorization accepts configured role", () => {
  let nextArg;
  authorize("ADMIN", "MANAGER")(
    { user: { role: "MANAGER" } },
    {},
    (x) => (nextArg = x),
  );
  assert.equal(nextArg, undefined);
});
test("authorization rejects an employee from manager endpoint", () => {
  let nextArg;
  authorize("MANAGER")(
    { user: { role: "EMPLOYEE" } },
    {},
    (x) => (nextArg = x),
  );
  assert.equal(nextArg.status, 403);
});
