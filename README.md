# OpsFlow — Operations Management System

OpsFlow is a production-oriented MERN application for managing projects, tasks, progress, team workload, comments, and audit history. It uses a client-server architecture: React consumes versioned REST-style Express APIs; Express owns authorization and business rules; MongoDB stores operational data.

## Features

- Registration/login with bcrypt password hashing and signed JWTs. The first registered account is the bootstrap admin; later registrations are employees.
- Backend RBAC for Admin, Manager, and Employee roles.
- Projects with membership, lifecycle dates, status, and calculated progress.
- Tasks with priority, controlled workflow, assignee, due date, comments, overdue flags, and audit trails.
- Live dashboard metrics, workload, and progress generated through MongoDB aggregation—not hardcoded data.
- Backend search, filters, sorting, date ranges, pagination, compound indexes, validation, and consistent errors.
- Responsive UI with loading, empty, error, validation, and confirmation states.

## Local setup

1. Install Node.js 20+ and MongoDB 7+ (or create a MongoDB Atlas database).
2. Copy `.env.example` to `.env` and replace `JWT_SECRET` with a long random value.
3. Run `npm install` from the repository root.
4. Run `npm run dev`; open `http://localhost:5173`.
5. Register the first account (it becomes Admin), create other accounts, and promote users through `PATCH /api/auth/users/:id/role`.

Run `npm test` for backend business-rule and authorization tests. Run `npm run build` for a production frontend build.

## Architecture and database design

`client/` is a Vite/React SPA. `server/` is an Express API organized into routes, auth middleware, reusable domain rules, and Mongoose models. In production, Express can serve the compiled SPA from `client/dist`.

- **User**: identity, unique email, excluded-by-default password hash, role, active flag.
- **Project**: manager, member references, dates, status; text and access/filter indexes.
- **Task**: project and assignee references, status, priority, due date, embedded comments; text and compound query indexes.
- **Audit**: actor, action, entity/project references, changed field, previous/new values, timestamp.

Important rules are server-side: employees only update their assigned task status; assignments must target project members; normal transitions follow `TODO → IN_PROGRESS → REVIEW → COMPLETED`; unauthorized project/task reads are rejected; meaningful creates, edits, transitions, and comments create audits.

## API

All protected requests use `Authorization: Bearer <token>`.

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/api/auth/register`, `/api/auth/login` | Identity |
| GET | `/api/auth/me`, `/api/auth/users` | Session and directory |
| PATCH | `/api/auth/users/:id/role` | Admin role management |
| GET/POST | `/api/projects` | Filtered project list / create |
| GET/PATCH | `/api/projects/:id` | Project, progress, activity / edit |
| GET/POST | `/api/tasks` | Filtered task list / create |
| GET/PATCH | `/api/tasks/:id` | Task, comments, activity / controlled edit |
| POST | `/api/tasks/:id/comments` | Add comment |
| GET | `/api/dashboard` | Role-scoped metrics and aggregations |
| GET | `/api/health` | Health check |

List endpoints accept `search`, `status`, `priority`, `assignee`, `from`, `to`, `sort`, `page`, and `limit` where applicable. Tasks also accept `project` and `overdue=true`.

## Deployment

One-service deployment (Render/Railway): provision MongoDB Atlas and deploy using the included `render.yaml` Blueprint, or set `npm install && npm run build` as the build command and `npm start` as the start command manually. Set `MONGODB_URI` to the Atlas connection string and `CLIENT_URL` to the final public service origin. `NODE_ENV=production` makes Express serve `client/dist`; the health check is `/api/health`.

Split deployment (Vercel/Netlify + Render/Railway): deploy `client/` with `VITE_API_URL` set to the public API URL, deploy the root backend separately, and set `CLIENT_URL` to the frontend origin. Allow the deployment service's IP range in Atlas.

Repository creation and public deployment require access to the owner's GitHub/hosting/MongoDB accounts. Never commit `.env`; only `.env.example` belongs in source control. After deployment, record:

- Live application URL: _pending hosting account connection_
- Backend/API URL: _pending hosting account connection_
- GitHub repository: _pending GitHub account connection_

## Key decisions and limitations

- JWTs are stored in local storage for a simple stateless API; a same-origin production deployment can be hardened further with short-lived access tokens in secure, HttpOnly cookies plus refresh-token rotation.
- Audit writes and entity writes are separate operations. A replica-set deployment should wrap them in MongoDB transactions when strict atomic audit guarantees are required.
- Tests cover the highest-risk domain rules and role middleware without requiring a database. A mature deployment should add MongoDB integration tests and browser end-to-end tests in CI.
