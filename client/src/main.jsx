import React, { createContext, useContext, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
  NavLink,
  useNavigate,
  useParams,
} from "react-router-dom";
import {
  LayoutDashboard,
  FolderKanban,
  ListTodo,
  LogOut,
  Plus,
  Search,
  AlertCircle,
  Clock3,
  CheckCircle2,
  Users,
  UserCog,
  ArrowLeft,
} from "lucide-react";
import { api } from "./api";
import "./styles.css";
import "./logout.css";
import "./workflow.css";
const Auth = createContext();
const useAuth = () => useContext(Auth);
function AuthProvider({ children }) {
  const [user, setUser] = useState(null),
    [loading, setLoading] = useState(true);
  useEffect(() => {
    localStorage.getItem("token")
      ? api("/auth/me")
          .then((x) => setUser(x.user))
          .catch(() => localStorage.removeItem("token"))
          .finally(() => setLoading(false))
      : setLoading(false);
  }, []);
  const logout = () => {
    localStorage.removeItem("token");
    setUser(null);
  };
  return (
    <Auth.Provider value={{ user, setUser, logout }}>
      {loading ? <FullLoader /> : children}
    </Auth.Provider>
  );
}
const FullLoader = () => (
  <div className="center">
    <span className="spinner" /> Loading OpsFlow…
  </div>
);
const ErrorBox = ({ message }) =>
  message ? (
    <div className="error">
      <AlertCircle size={18} />
      {message}
    </div>
  ) : null;
function Login() {
  const { user, setUser } = useAuth(),
    nav = useNavigate();
  const [mode, setMode] = useState("login"),
    [form, setForm] = useState({ name: "", email: "", password: "" }),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  if (user) return <Navigate to="/" />;
  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const x = await api(`/auth/${mode}`, {
        method: "POST",
        body: JSON.stringify(form),
      });
      localStorage.setItem("token", x.token);
      setUser(x.user);
      nav("/");
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="auth">
      <section className="auth-brand">
        <div className="logo">O</div>
        <h1>Operations, in flow.</h1>
        <p>
          Plan projects, balance workloads, and move every task forward with one
          focused workspace.
        </p>
      </section>
      <section className="auth-panel">
        <form className="card form" onSubmit={submit}>
          <div>
            <span className="eyebrow">WELCOME TO OPSFLOW</span>
            <h2>
              {mode === "login"
                ? "Sign in to your workspace"
                : "Create your account"}
            </h2>
          </div>
          <ErrorBox message={error} />
          {mode === "register" && (
            <label>
              Name
              <input
                required
                minLength="2"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </label>
          )}
          <label>
            Email
            <input
              required
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
            />
          </label>
          <label>
            Password
            <input
              required
              minLength="8"
              type="password"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
            />
          </label>
          <button disabled={busy}>
            {busy
              ? "Please wait…"
              : mode === "login"
                ? "Sign in"
                : "Create account"}
          </button>
          <p className="muted">
            {mode === "login" ? "New here?" : "Already registered?"}{" "}
            <a onClick={() => setMode(mode === "login" ? "register" : "login")}>
              {mode === "login" ? "Create account" : "Sign in"}
            </a>
          </p>
        </form>
      </section>
    </main>
  );
}
function Shell() {
  const { user, logout } = useAuth();
  if (!user) return <Navigate to="/login" />;
  return (
    <div className="app">
      <aside>
        <div className="brand">
          <div className="logo">O</div>
          <b>OpsFlow</b>
        </div>
        <nav>
          <NavLink to="/" end>
            <LayoutDashboard />
            Dashboard
          </NavLink>
          <NavLink to="/projects">
            <FolderKanban />
            Projects
          </NavLink>
          <NavLink to="/project-status">
            <CheckCircle2 />
            Status
          </NavLink>
          <NavLink to="/tasks">
            <ListTodo />
            Tasks
          </NavLink>
          {user.role !== "EMPLOYEE" && (
            <NavLink to="/tasks/new">
              <Plus />
              New task
            </NavLink>
          )}
          {user.role === "ADMIN" && (
            <NavLink to="/users">
              <UserCog />
              Users
            </NavLink>
          )}
        </nav>
        <div className="profile">
          <div className="avatar">{user.name?.[0]}</div>
          <div>
            <b>{user.name}</b>
            <small>{user.role}</small>
          </div>
          <button className="logout-button" onClick={logout} title="Logout">
            <LogOut />
            <span>Logout</span>
          </button>
        </div>
        <button className="mobile-logout" onClick={logout} title="Logout">
          <LogOut />
          <span>Logout</span>
        </button>
      </aside>
      <main className="content">
        <Routes>
          <Route index element={<Dashboard />} />
          <Route path="projects" element={<Projects />} />
          <Route path="projects/:id" element={<ProjectDetail />} />
          <Route path="project-status" element={<ProjectStatusPage />} />
          <Route path="tasks" element={<Tasks />} />
          <Route path="tasks/new" element={<TaskCreatePage />} />
          <Route path="tasks/:id" element={<TaskDetail />} />
          <Route path="users" element={<UsersPage />} />
        </Routes>
      </main>
    </div>
  );
}
function PageHead({ eyebrow, title, children }) {
  return (
    <header className="page-head">
      <div>
        <span className="eyebrow">{eyebrow}</span>
        <h1>{title}</h1>
      </div>
      {children}
    </header>
  );
}
function useLoad(path, deps = []) {
  const [state, setState] = useState({ loading: true, data: null, error: "" });
  useEffect(() => {
    let alive = true;
    setState((x) => ({ ...x, loading: true, error: "" }));
    api(path)
      .then((data) => alive && setState({ loading: false, data, error: "" }))
      .catch(
        (e) =>
          alive && setState({ loading: false, data: null, error: e.message }),
      );
    return () => (alive = false);
  }, deps);
  return state;
}
function Dashboard() {
  const s = useLoad("/dashboard", []);
  if (s.loading) return <FullLoader />;
  return (
    <>
      <PageHead eyebrow="OVERVIEW" title="Good work starts with clarity" />
      <ErrorBox message={s.error} />
      {s.data && (
        <>
          <div className="metrics">
            <Metric
              icon={<FolderKanban />}
              label="Total projects"
              value={s.data.projects.total}
            />
            <Metric
              icon={<Clock3 />}
              label="Active projects"
              value={s.data.projects.active}
            />
            <Metric
              icon={<CheckCircle2 />}
              label="Completed"
              value={s.data.projects.completed}
            />
            <Metric
              icon={<AlertCircle />}
              label="Overdue tasks"
              value={s.data.tasks.overdue}
              alert
            />
          </div>
          <div className="grid2">
            <section className="card">
              <h3>Project progress</h3>
              {s.data.progress.length ? (
                s.data.progress.map((p) => (
                  <div className="progress-row" key={p._id}>
                    <span>{p.name}</span>
                    <b>{p.progress}%</b>
                    <div className="bar">
                      <i style={{ width: `${p.progress}%` }} />
                    </div>
                  </div>
                ))
              ) : (
                <Empty text="No project activity yet" />
              )}
            </section>
            <section className="card">
              <h3>Team workload</h3>
              {s.data.workload.length ? (
                s.data.workload.map((w) => (
                  <div className="work" key={w._id}>
                    <div className="avatar">{w.name[0]}</div>
                    <span>
                      {w.name}
                      <small>{w.critical} critical</small>
                    </span>
                    <b>{w.tasks} tasks</b>
                  </div>
                ))
              ) : (
                <Empty text="No assigned work yet" />
              )}
            </section>
          </div>
        </>
      )}
    </>
  );
}
function Metric({ icon, label, value, alert }) {
  return (
    <article className={`metric ${alert ? "alert" : ""}`}>
      <div className="metric-icon">{icon}</div>
      <span>{label}</span>
      <strong>{value}</strong>
    </article>
  );
}
function UsersPage() {
  const { user } = useAuth();
  const [version, setVersion] = useState(0),
    [error, setError] = useState("");
  const s = useLoad("/auth/users", [version]);
  if (user.role !== "ADMIN") return <Navigate to="/" />;
  async function changeRole(id, role) {
    setError("");
    try {
      await api(`/auth/users/${id}/role`, {
        method: "PATCH",
        body: JSON.stringify({ role }),
      });
      setVersion((v) => v + 1);
    } catch (err) {
      setError(err.message);
      setVersion((v) => v + 1);
    }
  }
  return (
    <>
      <PageHead eyebrow="ADMINISTRATION" title="Users & roles" />
      <ErrorBox message={error || s.error} />
      {s.loading ? (
        <FullLoader />
      ) : (
        <div className="card table-wrap">
          <table>
            <thead>
              <tr>
                <th>User</th>
                <th>Email</th>
                <th>Role</th>
              </tr>
            </thead>
            <tbody>
              {s.data?.users.map((u) => {
                const isCurrent = u._id === (user._id || user.id);
                return (
                  <tr key={u._id}>
                    <td>
                      <b>{u.name}</b>
                      {isCurrent && <small className="muted"> (You)</small>}
                    </td>
                    <td>{u.email}</td>
                    <td>
                      <select
                        value={u.role}
                        disabled={isCurrent}
                        title={
                          isCurrent
                            ? "You cannot change your own Admin role"
                            : ""
                        }
                        onChange={(e) => changeRole(u._id, e.target.value)}
                      >
                        <option value="ADMIN">Admin</option>
                        <option value="MANAGER">Manager</option>
                        <option value="EMPLOYEE">Employee</option>
                      </select>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
function ProjectStatusPage() {
  const { user } = useAuth();
  const [version, setVersion] = useState(0),
    [error, setError] = useState("");
  const s = useLoad("/projects?limit=100&sort=name", [version]);
  async function change(project, status) {
    if (!confirm(`Change ${project.name} to ${status.replace("_", " ")}?`))
      return;
    setError("");
    try {
      await api(`/projects/${project._id}`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      setVersion((v) => v + 1);
    } catch (err) {
      setError(err.message);
    }
  }
  return (
    <>
      <PageHead eyebrow="PROJECT CONTROL" title="Project status" />
      <ErrorBox message={error || s.error} />
      {s.loading ? (
        <FullLoader />
      ) : (
        <div className="card table-wrap">
          <table>
            <thead>
              <tr>
                <th>Project</th>
                <th>Manager</th>
                <th>Deadline</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {s.data?.data.map((p) => {
                const editable =
                  user.role === "ADMIN" ||
                  (user.role === "MANAGER" && p.manager._id === user._id);
                return (
                  <tr key={p._id}>
                    <td>
                      <NavLink to={`/projects/${p._id}`}>
                        <b>{p.name}</b>
                      </NavLink>
                    </td>
                    <td>{p.manager.name}</td>
                    <td>{new Date(p.deadline).toLocaleDateString()}</td>
                    <td>
                      {editable ? (
                        <select
                          value={p.status}
                          onChange={(e) => change(p, e.target.value)}
                        >
                          {["PLANNING", "ACTIVE", "ON_HOLD", "COMPLETED"].map(
                            (x) => (
                              <option key={x} value={x}>
                                {x.replace("_", " ")}
                              </option>
                            ),
                          )}
                        </select>
                      ) : (
                        <span className={`status ${p.status}`}>
                          {p.status.replace("_", " ")}
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
function TaskCreatePage() {
  const { user } = useAuth();
  const nav = useNavigate();
  const projects = useLoad("/projects?limit=100&sort=name", []);
  const [form, setForm] = useState({
      project: "",
      title: "",
      description: "",
      priority: "MEDIUM",
      assignee: "",
      dueDate: "",
    }),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  if (user.role === "EMPLOYEE") return <Navigate to="/tasks" />;
  const project = projects.data?.data.find((x) => x._id === form.project);
  const employees = project?.members.filter((x) => x.role === "EMPLOYEE") || [];
  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const result = await api("/tasks", {
        method: "POST",
        body: JSON.stringify(form),
      });
      nav(`/tasks/${result.task._id}`);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <PageHead eyebrow="EXECUTION" title="Create task" />
      <ErrorBox message={error || projects.error} />
      {projects.loading ? (
        <FullLoader />
      ) : (
        <form className="card create-form" onSubmit={submit}>
          <label>
            Project
            <select
              required
              value={form.project}
              onChange={(e) =>
                setForm({ ...form, project: e.target.value, assignee: "" })
              }
            >
              <option value="">Select project</option>
              {projects.data?.data.map((x) => (
                <option key={x._id} value={x._id}>
                  {x.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Assigned employee
            <select
              required
              value={form.assignee}
              disabled={!project}
              onChange={(e) => setForm({ ...form, assignee: e.target.value })}
            >
              <option value="">
                {project ? "Select project employee" : "Select a project first"}
              </option>
              {employees.map((x) => (
                <option key={x._id} value={x._id}>
                  {x.name}
                </option>
              ))}
            </select>
          </label>
          <input
            required
            minLength="2"
            placeholder="Task title"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
          />
          <textarea
            placeholder="Task description"
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
          />
          <label>
            Priority
            <select
              value={form.priority}
              onChange={(e) => setForm({ ...form, priority: e.target.value })}
            >
              {["LOW", "MEDIUM", "HIGH", "CRITICAL"].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </label>
          <label>
            Due date
            <input
              required
              type="date"
              value={form.dueDate}
              onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
            />
          </label>
          <div>
            <button disabled={busy || !employees.length}>
              {busy ? "Creating…" : "Create task"}
            </button>
            {project && !employees.length && (
              <small className="muted">
                {" "}
                Add at least one Employee to this project first.
              </small>
            )}
          </div>
        </form>
      )}
    </>
  );
}
function Empty({ text }) {
  return (
    <div className="empty">
      <FolderKanban />
      <p>{text}</p>
    </div>
  );
}
function Projects() {
  const { user } = useAuth();
  const [q, setQ] = useState(""),
    [page, setPage] = useState(1),
    [version, setVersion] = useState(0),
    [show, setShow] = useState(false),
    [form, setForm] = useState({
      name: "",
      description: "",
      startDate: "",
      deadline: "",
      members: [],
    }),
    [formError, setFormError] = useState("");
  const s = useLoad(`/projects?search=${encodeURIComponent(q)}&page=${page}`, [
    q,
    page,
    version,
  ]);
  const users = useLoad("/auth/users", []);
  async function create(e) {
    e.preventDefault();
    setFormError("");
    try {
      await api("/projects", { method: "POST", body: JSON.stringify(form) });
      setShow(false);
      setForm({
        name: "",
        description: "",
        startDate: "",
        deadline: "",
        members: [],
      });
      setVersion((v) => v + 1);
    } catch (err) {
      setFormError(err.message);
    }
  }
  return (
    <>
      <PageHead eyebrow="WORKSPACE" title="Projects">
        {user.role !== "EMPLOYEE" && (
          <button onClick={() => setShow(!show)}>
            <Plus />
            New project
          </button>
        )}
      </PageHead>
      {show && (
        <form className="card create-form" onSubmit={create}>
          <h3>Create project</h3>
          <ErrorBox message={formError} />
          <input
            required
            minLength="2"
            placeholder="Project name"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
          />
          <textarea
            placeholder="Description"
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
          />
          <label>
            Start date
            <input
              required
              type="date"
              value={form.startDate}
              onChange={(e) => setForm({ ...form, startDate: e.target.value })}
            />
          </label>
          <label>
            Deadline
            <input
              required
              type="date"
              min={form.startDate}
              value={form.deadline}
              onChange={(e) => setForm({ ...form, deadline: e.target.value })}
            />
          </label>
          <label>
            Team members
            <select
              multiple
              value={form.members}
              onChange={(e) =>
                setForm({
                  ...form,
                  members: [...e.target.selectedOptions].map((x) => x.value),
                })
              }
            >
              {users.data?.users
                .filter((x) => x.role === "EMPLOYEE")
                .map((x) => (
                  <option key={x._id} value={x._id}>
                    {x.name} — {x.email}
                  </option>
                ))}
            </select>
          </label>
          <div>
            <button>Create project</button>{" "}
            <button
              type="button"
              className="secondary"
              onClick={() => setShow(false)}
            >
              Cancel
            </button>
          </div>
        </form>
      )}
      <div className="toolbar">
        <Search />
        <input
          placeholder="Search projects…"
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setPage(1);
          }}
        />
      </div>
      <ErrorBox message={s.error} />
      {s.loading ? (
        <FullLoader />
      ) : s.data?.data.length ? (
        <div className="project-grid">
          {s.data.data.map((p) => (
            <NavLink
              className="card project"
              to={`/projects/${p._id}`}
              key={p._id}
            >
              <span className={`status ${p.status}`}>
                {p.status.replace("_", " ")}
              </span>
              <h3>{p.name}</h3>
              <p>{p.description || "No description provided."}</p>
              <div className="project-meta">
                <span>
                  <Users /> {p.members.length}
                </span>
                <span>
                  <Clock3 /> {new Date(p.deadline).toLocaleDateString()}
                </span>
              </div>
            </NavLink>
          ))}
        </div>
      ) : (
        <Empty text="No projects match your search" />
      )}
    </>
  );
}
function Tasks() {
  const [filters, setFilters] = useState({
    search: "",
    status: "",
    priority: "",
  });
  const params = new URLSearchParams(filters);
  const s = useLoad(`/tasks?${params}`, [
    filters.search,
    filters.status,
    filters.priority,
  ]);
  return (
    <>
      <PageHead eyebrow="EXECUTION" title="Tasks" />
      <div className="toolbar">
        <Search />
        <input
          placeholder="Search tasks…"
          value={filters.search}
          onChange={(e) => setFilters({ ...filters, search: e.target.value })}
        />
        <select
          value={filters.status}
          onChange={(e) => setFilters({ ...filters, status: e.target.value })}
        >
          <option value="">All statuses</option>
          {["TODO", "IN_PROGRESS", "REVIEW", "COMPLETED"].map((x) => (
            <option>{x.replace("_", " ")}</option>
          ))}
        </select>
        <select
          value={filters.priority}
          onChange={(e) => setFilters({ ...filters, priority: e.target.value })}
        >
          <option value="">All priorities</option>
          {["LOW", "MEDIUM", "HIGH", "CRITICAL"].map((x) => (
            <option>{x}</option>
          ))}
        </select>
      </div>
      <ErrorBox message={s.error} />
      {s.loading ? (
        <FullLoader />
      ) : s.data?.data.length ? (
        <div className="card table-wrap">
          <table>
            <thead>
              <tr>
                <th>Task</th>
                <th>Project</th>
                <th>Assignee</th>
                <th>Priority</th>
                <th>Status</th>
                <th>Due</th>
              </tr>
            </thead>
            <tbody>
              {s.data.data.map((t) => (
                <tr
                  key={t._id}
                  onClick={() => (location.href = `/tasks/${t._id}`)}
                >
                  <td>
                    <b>{t.title}</b>
                  </td>
                  <td>{t.project.name}</td>
                  <td>{t.assignee.name}</td>
                  <td>
                    <span className={`priority ${t.priority}`}>
                      {t.priority}
                    </span>
                  </td>
                  <td>{t.status.replace("_", " ")}</td>
                  <td className={t.overdue ? "overdue" : ""}>
                    {new Date(t.dueDate).toLocaleDateString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <Empty text="No tasks found" />
      )}
    </>
  );
}
function ProjectDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const [version, setVersion] = useState(0),
    [members, setMembers] = useState([]),
    [manager, setManager] = useState(""),
    [task, setTask] = useState({
      title: "",
      description: "",
      priority: "MEDIUM",
      assignee: "",
      dueDate: "",
    }),
    [error, setError] = useState("");
  const s = useLoad(`/projects/${id}`, [id, version]),
    users = useLoad("/auth/users", []),
    tasks = useLoad(`/tasks?project=${id}&limit=100`, [id, version]);
  useEffect(() => {
    if (s.data?.project) {
      setMembers(s.data.project.members.map((x) => x._id));
      setManager(s.data.project.manager._id);
    }
  }, [s.data?.project?._id, version]);
  if (s.loading) return <FullLoader />;
  if (s.error) return <ErrorBox message={s.error} />;
  const { project, progress, activity } = s.data;
  const canManage =
    user.role === "ADMIN" ||
    (user.role === "MANAGER" && project.manager._id === user._id);
  const selectedEmployees =
    users.data?.users.filter(
      (x) => x.role === "EMPLOYEE" && members.includes(x._id),
    ) || [];
  async function saveTeam(e) {
    e.preventDefault();
    setError("");
    try {
      await api(`/projects/${id}`, {
        method: "PATCH",
        body: JSON.stringify({
          members,
          ...(user.role === "ADMIN" && { manager }),
        }),
      });
      setVersion((v) => v + 1);
    } catch (err) {
      setError(err.message);
    }
  }
  async function createTask(e) {
    e.preventDefault();
    setError("");
    try {
      await api("/tasks", {
        method: "POST",
        body: JSON.stringify({ ...task, project: id }),
      });
      setTask({
        title: "",
        description: "",
        priority: "MEDIUM",
        assignee: "",
        dueDate: "",
      });
      setVersion((v) => v + 1);
    } catch (err) {
      setError(err.message);
    }
  }
  return (
    <>
      <NavLink className="back" to="/projects">
        <ArrowLeft />
        Projects
      </NavLink>
      <PageHead eyebrow={project.status} title={project.name} />
      <ErrorBox message={error} />
      <div className="grid2">
        <section className="card">
          <h3>Project brief</h3>
          <p>{project.description}</p>
          <div className="bar">
            <i style={{ width: `${progress}%` }} />
          </div>
          <p>{progress}% complete</p>
          <p>
            <b>Manager:</b> {project.manager.name}
          </p>
          {canManage ? (
            <form className="project-admin" onSubmit={saveTeam}>
              <h4>Manage project team</h4>
              {user.role === "ADMIN" && (
                <label>
                  Project manager
                  <select
                    value={manager}
                    onChange={(e) => setManager(e.target.value)}
                  >
                    {users.data?.users
                      .filter((x) => ["ADMIN", "MANAGER"].includes(x.role))
                      .map((x) => (
                        <option key={x._id} value={x._id}>
                          {x.name} — {x.role}
                        </option>
                      ))}
                  </select>
                </label>
              )}
              <label>
                Project members
                <select
                  multiple
                  value={members}
                  onChange={(e) =>
                    setMembers(
                      [...e.target.selectedOptions].map((x) => x.value),
                    )
                  }
                >
                  {users.data?.users.map((x) => (
                    <option key={x._id} value={x._id}>
                      {x.name} — {x.role}
                    </option>
                  ))}
                </select>
              </label>
              <button>Save team</button>
            </form>
          ) : (
            <>
              <h4>Team</h4>
              <div className="chips">
                {project.members.map((m) => (
                  <span key={m._id}>{m.name}</span>
                ))}
              </div>
            </>
          )}
        </section>
        <Activity items={activity} />
      </div>
      {canManage && (
        <form className="card create-form task-create" onSubmit={createTask}>
          <h3>Create and assign task</h3>
          <input
            required
            minLength="2"
            placeholder="Task title"
            value={task.title}
            onChange={(e) => setTask({ ...task, title: e.target.value })}
          />
          <textarea
            placeholder="Task description"
            value={task.description}
            onChange={(e) => setTask({ ...task, description: e.target.value })}
          />
          <label>
            Priority
            <select
              value={task.priority}
              onChange={(e) => setTask({ ...task, priority: e.target.value })}
            >
              {["LOW", "MEDIUM", "HIGH", "CRITICAL"].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </label>
          <label>
            Assigned employee
            <select
              required
              value={task.assignee}
              onChange={(e) => setTask({ ...task, assignee: e.target.value })}
            >
              <option value="">Select employee</option>
              {selectedEmployees.map((x) => (
                <option key={x._id} value={x._id}>
                  {x.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Due date
            <input
              required
              type="date"
              value={task.dueDate}
              onChange={(e) => setTask({ ...task, dueDate: e.target.value })}
            />
          </label>
          <div>
            <button disabled={!selectedEmployees.length}>Create task</button>
            {!selectedEmployees.length && (
              <small className="muted">
                {" "}
                Add an Employee to the project team first.
              </small>
            )}
          </div>
        </form>
      )}
      <section className="card project-tasks">
        <h3>Project tasks</h3>
        {tasks.loading ? (
          <FullLoader />
        ) : tasks.data?.data.length ? (
          <table>
            <thead>
              <tr>
                <th>Task</th>
                <th>Employee</th>
                <th>Priority</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {tasks.data.data.map((t) => (
                <tr
                  key={t._id}
                  onClick={() => (location.href = `/tasks/${t._id}`)}
                >
                  <td>
                    <b>{t.title}</b>
                  </td>
                  <td>{t.assignee.name}</td>
                  <td>
                    <span className={`priority ${t.priority}`}>
                      {t.priority}
                    </span>
                  </td>
                  <td>{t.status.replace("_", " ")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <Empty text="No tasks created for this project" />
        )}
      </section>
    </>
  );
}
function Activity({ items }) {
  return (
    <section className="card">
      <h3>Activity</h3>
      {items.length ? (
        items.map((a) => (
          <div className="activity" key={a._id}>
            <div className="dot" />
            <p>
              <b>{a.user?.name}</b> {a.action.toLowerCase()}{" "}
              {a.field || a.entityType.toLowerCase()}
              <small>{new Date(a.createdAt).toLocaleString()}</small>
            </p>
          </div>
        ))
      ) : (
        <Empty text="No activity yet" />
      )}
    </section>
  );
}
function TaskDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const [version, setVersion] = useState(0),
    [comment, setComment] = useState("");
  const s = useLoad(`/tasks/${id}`, [id, version]),
    users = useLoad("/auth/users", []);
  if (s.loading) return <FullLoader />;
  if (s.error) return <ErrorBox message={s.error} />;
  const { task, activity } = s.data;
  const canManage =
    user.role === "ADMIN" ||
    (user.role === "MANAGER" && task.project.manager === user._id);
  const employeeMembers =
    users.data?.users.filter(
      (x) => x.role === "EMPLOYEE" && task.project.members.includes(x._id),
    ) || [];
  async function update(changes) {
    try {
      await api(`/tasks/${id}`, {
        method: "PATCH",
        body: JSON.stringify(changes),
      });
      setVersion((v) => v + 1);
    } catch (err) {
      alert(err.message);
    }
  }
  async function status(e) {
    const nextStatus = e.target.value;
    if (!confirm(`Move this task to ${nextStatus}?`)) {
      e.target.value = task.status;
      return;
    }
    await update({ status: nextStatus });
  }
  async function add(e) {
    e.preventDefault();
    if (!comment.trim()) return;
    try {
      await api(`/tasks/${id}/comments`, {
        method: "POST",
        body: JSON.stringify({ body: comment }),
      });
      setComment("");
      setVersion((v) => v + 1);
    } catch (err) {
      alert(err.message);
    }
  }
  return (
    <>
      <NavLink className="back" to="/tasks">
        <ArrowLeft />
        Tasks
      </NavLink>
      <PageHead eyebrow={task.project.name} title={task.title} />
      <div className="grid2">
        <section className="card">
          <div className="detail-line">
            <span>Status</span>
            <select value={task.status} onChange={status}>
              {["TODO", "IN_PROGRESS", "REVIEW", "COMPLETED"].map((x) => (
                <option key={x} value={x}>
                  {x.replace("_", " ")}
                </option>
              ))}
            </select>
          </div>
          <div className="detail-line">
            <span>Priority</span>
            {canManage ? (
              <select
                value={task.priority}
                onChange={(e) => update({ priority: e.target.value })}
              >
                {["LOW", "MEDIUM", "HIGH", "CRITICAL"].map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            ) : (
              <b className={`priority ${task.priority}`}>{task.priority}</b>
            )}
          </div>
          <div className="detail-line">
            <span>Assignee</span>
            {canManage ? (
              <select
                value={task.assignee._id}
                onChange={(e) => update({ assignee: e.target.value })}
              >
                {employeeMembers.map((x) => (
                  <option key={x._id} value={x._id}>
                    {x.name}
                  </option>
                ))}
              </select>
            ) : (
              <b>{task.assignee.name}</b>
            )}
          </div>
          <div className="detail-line">
            <span>Due</span>
            <b className={task.overdue ? "overdue" : ""}>
              {new Date(task.dueDate).toLocaleDateString()}
            </b>
          </div>
          <hr />
          <p>{task.description}</p>
          <h3>Comments</h3>
          {task.comments.map((c) => (
            <div className="comment" key={c._id}>
              <b>{c.user.name}</b>
              <p>{c.body}</p>
            </div>
          ))}
          <form className="comment-form" onSubmit={add}>
            <textarea
              placeholder="Add a comment…"
              value={comment}
              onChange={(e) => setComment(e.target.value)}
            />
            <button>Post comment</button>
          </form>
        </section>
        <Activity items={activity} />
      </div>
    </>
  );
}
function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/*" element={<Shell />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
createRoot(document.getElementById("root")).render(<App />);
