const test = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");

process.env.NODE_ENV = "test";
process.env.JWT_SECRET = "isolated-business-test-secret";
const app = require("../src/app");

const databaseName = `opsflow_business_test_${process.pid}`;
let server;
let baseUrl;

async function request(path, { token, method = "GET", body } = {}) {
  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(token && { Authorization: `Bearer ${token}` }),
    },
    ...(body && { body: JSON.stringify(body) }),
  });
  const data = await response.json();
  return { status: response.status, data };
}

async function register(name, email) {
  const response = await request("/api/auth/register", {
    method: "POST",
    body: { name, email, password: "Password@123" },
  });
  assert.equal(response.status, 201);
  return response.data;
}

test.before(async () => {
  await mongoose.connect(`mongodb://127.0.0.1:27017/${databaseName}`);
  server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

test.after(async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
  await new Promise((resolve) => server.close(resolve));
});

test("complete Admin, Manager, and Employee business workflow", async () => {
  const admin = await register("QA Admin", "qa-admin@example.com");
  const manager = await register("QA Manager", "qa-manager@example.com");
  const employee = await register("QA Employee", "qa-employee@example.com");
  const employee2 = await register(
    "QA Employee Two",
    "qa-employee2@example.com",
  );
  const outsider = await register("QA Outsider", "qa-outsider@example.com");

  let response = await request(`/api/auth/users/${manager.user.id}/role`, {
    token: admin.token,
    method: "PATCH",
    body: { role: "MANAGER" },
  });
  assert.equal(response.status, 200, "Admin promotes Manager");
  response = await request(`/api/auth/users/${admin.user.id}/role`, {
    token: admin.token,
    method: "PATCH",
    body: { role: "EMPLOYEE" },
  });
  assert.equal(
    response.status,
    400,
    "Admin cannot accidentally remove own Admin role",
  );

  response = await request("/api/projects", {
    token: admin.token,
    method: "POST",
    body: {
      name: "QA Operations Project",
      description: "Isolated role workflow test",
      startDate: "2026-08-01",
      deadline: "2026-12-31",
      status: "ACTIVE",
      manager: manager.user.id,
      members: [employee.user.id, employee2.user.id],
    },
  });
  assert.equal(response.status, 201, "Admin creates a Manager-owned project");
  const projectId = response.data.project._id;

  response = await request(`/api/projects/${projectId}`, {
    token: employee.token,
  });
  assert.equal(
    response.status,
    200,
    "Project member can view assigned project",
  );
  response = await request(`/api/projects/${projectId}`, {
    token: outsider.token,
  });
  assert.equal(response.status, 403, "Outsider cannot view project");
  response = await request(`/api/projects/${projectId}`, {
    token: employee.token,
    method: "PATCH",
    body: { status: "COMPLETED" },
  });
  assert.equal(response.status, 403, "Employee cannot change project status");
  response = await request(`/api/projects/${projectId}`, {
    token: manager.token,
    method: "PATCH",
    body: { status: "ON_HOLD" },
  });
  assert.equal(response.status, 200, "Assigned Manager changes project status");
  assert.equal(response.data.project.status, "ON_HOLD");

  response = await request("/api/tasks", {
    token: manager.token,
    method: "POST",
    body: {
      project: projectId,
      title: "Prepare release checklist",
      description: "Validate critical operations",
      priority: "CRITICAL",
      assignee: outsider.user.id,
      dueDate: "2026-08-01",
    },
  });
  assert.equal(response.status, 400, "Manager cannot assign outsider");

  response = await request("/api/tasks", {
    token: manager.token,
    method: "POST",
    body: {
      project: projectId,
      title: "Prepare release checklist",
      description: "Validate critical operations",
      priority: "CRITICAL",
      assignee: employee.user.id,
      dueDate: "2026-08-01",
    },
  });
  assert.equal(
    response.status,
    201,
    "Manager assigns task to project Employee",
  );
  const taskId = response.data.task._id;

  response = await request(`/api/tasks/${taskId}`, { token: outsider.token });
  assert.equal(response.status, 403, "Outsider cannot read task");
  response = await request(`/api/tasks/${taskId}`, {
    token: employee.token,
    method: "PATCH",
    body: { priority: "LOW" },
  });
  assert.equal(response.status, 200);
  assert.equal(
    response.data.task.priority,
    "CRITICAL",
    "Employee cannot change priority",
  );
  response = await request(`/api/tasks/${taskId}`, {
    token: employee.token,
    method: "PATCH",
    body: { status: "COMPLETED" },
  });
  assert.equal(response.status, 400, "Employee cannot skip workflow states");

  for (const status of ["IN_PROGRESS", "REVIEW"]) {
    response = await request(`/api/tasks/${taskId}`, {
      token: employee.token,
      method: "PATCH",
      body: { status },
    });
    assert.equal(response.status, 200, `Employee moves task to ${status}`);
  }

  response = await request(`/api/tasks/${taskId}/comments`, {
    token: employee.token,
    method: "POST",
    body: { body: "Ready for manager review." },
  });
  assert.equal(response.status, 201, "Employee adds comment");

  response = await request(`/api/tasks/${taskId}`, {
    token: manager.token,
    method: "PATCH",
    body: { assignee: employee2.user.id, priority: "HIGH" },
  });
  assert.equal(
    response.status,
    200,
    "Manager reassigns task and changes priority",
  );
  response = await request(`/api/tasks/${taskId}`, {
    token: employee.token,
    method: "PATCH",
    body: { status: "COMPLETED" },
  });
  assert.equal(response.status, 403, "Previous assignee loses update access");
  response = await request(`/api/tasks/${taskId}`, {
    token: employee2.token,
    method: "PATCH",
    body: { status: "COMPLETED" },
  });
  assert.equal(response.status, 200, "New assignee completes reviewed task");

  response = await request("/api/dashboard", { token: manager.token });
  assert.equal(response.status, 200);
  assert.equal(response.data.projects.total, 1);
  assert.equal(response.data.tasks.total, 1);

  response = await request(`/api/tasks/${taskId}`, { token: manager.token });
  assert.equal(response.status, 200);
  assert.ok(
    response.data.activity.length >= 6,
    "Important actions create audit history",
  );
});
