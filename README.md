# OpsFlow — Operations Management System

OpsFlow is a production-oriented MERN application for managing projects, tasks, progress, team workload, comments, and audit history. It uses a client-server architecture: React consumes versioned REST-style Express APIs; Express owns authorization and business rules; MongoDB stores operational data.

## Live application

- **Application:** [https://opsflow-operations-management.onrender.com](https://opsflow-operations-management.onrender.com)
- **API:** [https://opsflow-operations-management.onrender.com/api](https://opsflow-operations-management.onrender.com/api)
- **Health check:** [https://opsflow-operations-management.onrender.com/api/health](https://opsflow-operations-management.onrender.com/api/health)
- **Repository:** [https://github.com/GayathriPalraj-dev/project_management_system](https://github.com/GayathriPalraj-dev/project_management_system)

The application is deployed as one Render web service: Express serves the compiled React application and the REST API, while MongoDB Atlas provides the production database.

## Features

- Registration/login with bcrypt password hashing and signed JWTs. The first registered account is the bootstrap admin; later registrations are employees.
- Backend RBAC for Admin, Manager, and Employee roles.
- Admin user/role management with self-demotion and last-Admin safeguards.
- Projects with membership, lifecycle dates, status, and calculated progress.
- Dedicated project status controls for Planning, Active, On Hold, and Completed.
- Tasks with priority, controlled workflow, assignment/reassignment, due date, comments, overdue flags, and audit trails.
- Dedicated task-creation workflow restricted to active project Employees.
- Live dashboard metrics, workload, and progress generated through MongoDB aggregation—not hardcoded data.
- Backend search, filters, sorting, date ranges, pagination, compound indexes, validation, and consistent errors.
- Responsive UI with loading, empty, error, validation, and confirmation states.

## Local setup

1. Install Node.js 20+ and MongoDB 7+ (or create a MongoDB Atlas database).
2. Copy `.env.example` to `.env` and replace `JWT_SECRET` with a long random value.
3. Run `npm install` from the repository root.
4. Run `npm run dev`; open `http://localhost:5173`.
5. Register the first account (it becomes Admin), create other accounts, and manage their roles from the Admin **Users** screen.

Run `npm test` for backend business-rule and authorization tests. Run `npm run build` for a production frontend build.

## Architecture and database design

`client/` is a Vite/React SPA. `server/` is an Express API organized into routes, auth middleware, reusable domain rules, and Mongoose models. In production, Express can serve the compiled SPA from `client/dist`.

- **User**: identity, unique email, excluded-by-default password hash, role, active flag.
- **Project**: manager, member references, dates, status; text and access/filter indexes.
- **Task**: project and assignee references, status, priority, due date, embedded comments; text and compound query indexes.
- **Audit**: actor, action, entity/project references, changed field, previous/new values, timestamp.

Important rules are server-side: employees only update their assigned task status; assignments must target active Employees who belong to the project; normal transitions follow `TODO → IN_PROGRESS → REVIEW → COMPLETED`; unauthorized project/task reads are rejected; previous assignees lose update access after reassignment; meaningful creates, edits, transitions, reassignments, and comments create audits.

## Role workflow

- **Admin:** manages roles, projects, Managers, project membership, tasks, status, and system-wide access.
- **Manager:** manages assigned projects, team membership, project status, task creation, priority, and reassignment.
- **Employee:** views assigned projects/tasks, moves their own work through valid status transitions, and adds comments.

Tasks normally move through `TODO → IN_PROGRESS → REVIEW → COMPLETED`. Invalid jumps are rejected by the backend; Admin may perform an explicit override.

## API

All protected requests use `Authorization: Bearer <token>`.

| Method    | Endpoint                                | Purpose                                    |
| --------- | --------------------------------------- | ------------------------------------------ |
| POST      | `/api/auth/register`, `/api/auth/login` | Identity                                   |
| GET       | `/api/auth/me`, `/api/auth/users`       | Session and directory                      |
| PATCH     | `/api/auth/users/:id/role`              | Admin role management                      |
| GET/POST  | `/api/projects`                         | Filtered project list / create             |
| GET/PATCH | `/api/projects/:id`                     | Project, progress, activity / edit         |
| GET/POST  | `/api/tasks`                            | Filtered task list / create                |
| GET/PATCH | `/api/tasks/:id`                        | Task, comments, activity / controlled edit |
| POST      | `/api/tasks/:id/comments`               | Add comment                                |
| GET       | `/api/dashboard`                        | Role-scoped metrics and aggregations       |
| GET       | `/api/health`                           | Health check                               |

List endpoints accept `search`, `status`, `priority`, `assignee`, `from`, `to`, `sort`, `page`, and `limit` where applicable. Tasks also accept `project` and `overdue=true`.

## Deployment

One-service deployment (Render/Railway): provision MongoDB Atlas and deploy using the included `render.yaml` Blueprint, or set `npm install && npm run build` as the build command and `npm start` as the start command manually. Set `MONGODB_URI` to the Atlas connection string and `CLIENT_URL` to the final public service origin. `NODE_ENV=production` makes Express serve `client/dist`; the health check is `/api/health`.

Split deployment (Vercel/Netlify + Render/Railway): deploy `client/` with `VITE_API_URL` set to the public API URL, deploy the root backend separately, and set `CLIENT_URL` to the frontend origin. Allow the deployment service's IP range in Atlas.

Production uses the included `render.yaml`, MongoDB Atlas, automatically generated `JWT_SECRET`, and protected Render environment variables. Never commit `.env`, database passwords, JWT secrets, or complete connection strings; only `.env.example` belongs in source control.

Verified production URLs:

- Live application: `https://opsflow-operations-management.onrender.com`
- Backend/API: `https://opsflow-operations-management.onrender.com/api`
- GitHub repository: `https://github.com/GayathriPalraj-dev/project_management_system`

## Key decisions and limitations

- JWTs are stored in local storage for a simple stateless API; a same-origin production deployment can be hardened further with short-lived access tokens in secure, HttpOnly cookies plus refresh-token rotation.
- Audit writes and entity writes are separate operations. A replica-set deployment should wrap them in MongoDB transactions when strict atomic audit guarantees are required.
- Automated coverage includes unit tests for authentication, authorization, membership, and status rules plus an isolated MongoDB integration workflow covering Admin, Manager, Employees, an outsider, reassignment, comments, dashboard data, and audit history. Browser end-to-end tests and CI automation remain future improvements.
- The free Render service can spin down during inactivity, so its first request after a quiet period may take approximately 50 seconds.
