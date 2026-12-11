# Fixora — Smart Complaint Management System

A full-stack, VS Code-ready starter for a community complaint and incident management platform. It includes an interactive React dashboard, an Express API, local persistent JSON storage, server-enforced Role-Based Access Control (RBAC), complaint workflows, emergency reporting, authenticated image attachments, notifications, and Socket.IO refresh events.

> **Theme:** warm ivory, forest green, coral, and amber. No blue theme.

## 1. Requirements

- Node.js **20 or newer** (Node 20 LTS recommended)
- npm (included with Node.js)
- Visual Studio Code
- Internet connection for the first `npm install` (to download packages and the Google Fonts used by the UI)

No separate database server is required for the starter. The API creates `server/data/db.json` automatically on first run and persists changes there. For AI-assisted / vibe-coding iterations, see [`AI_CONTEXT.md`](AI_CONTEXT.md) for the design system, architecture guardrails, and a reusable prompt.

## 2. Run in VS Code

1. Extract the `Fixora.zip` folder.
2. Open the extracted **Fixora** folder in VS Code (`File → Open Folder`).
3. Open the integrated terminal (`Terminal → New Terminal`).
4. Check Node and npm:

   ```bash
   node -v
   npm -v
   ```

5. Install all frontend and backend dependencies from the project root:

   ```bash
   npm install
   ```

6. (Recommended) Copy the example environment file:

   **Windows PowerShell**

   ```powershell
   Copy-Item server/.env.example server/.env
   ```

   **macOS / Linux**

   ```bash
   cp server/.env.example server/.env
   ```

   The sample secret is suitable only for local development. Change `JWT_SECRET` to a long random value before deployment.

7. Start both applications:

   ```bash
   npm run dev
   ```

8. Open the frontend in your browser:

   **http://localhost:5173**

   The API runs at **http://localhost:4000**. Its health check is **http://localhost:4000/api/health**.

Press `Ctrl + C` in the terminal to stop both processes.

## 3. Demo login accounts

All seeded demo users use the same password: **`Fixora@123`**.

| Role | Email | What to explore |
|---|---|---|
| Resident | `resident@fixora.local` | Submit reports, view own reports, reopen resolved reports, notifications |
| Area moderator | `moderator@fixora.local` | View Central Community reports, review and verify reports |
| Department officer | `officer@fixora.local` | Road department queue, assign road jobs to the field worker |
| Field worker | `worker@fixora.local` | View assigned road task, update progress and resolution evidence via notes |
| Supervisor | `supervisor@fixora.local` | Department queue and supervisor status controls |
| Emergency coordinator | `emergency@fixora.local` | Critical incident desk and response status updates |
| Administrator | `admin@fixora.local` | All reports, user role management, system-wide views, activity log |

The login page includes demo account shortcuts. Select a role, then sign in with the demo password above.

## 4. What's included

### Frontend

- Responsive React + Vite single-page application
- Warm forest-green / ivory interface with coral emergency accents
- Role-aware side navigation and dashboards
- Login screen with demo account shortcuts and self-service resident registration
- Overview cards, category activity bars, community announcements
- Complaint queue with search and status/priority filters
- Complaint submission with category, priority, location, optional GPS coordinates, and image attachments
- Emergency reporting workflow
- Complaint detail panel with activity timeline, evidence uploads, and resident feedback
- Assignment controls for authorized department roles
- Real-time dashboard refresh when server events occur
- Notifications panel and mark-as-read actions
- Team, user-management, and audit-log screens

### Backend

- Express REST API
- JWT authentication and bcrypt password hashing
- Server-side role checks and area/department/assignment scoping
- File upload validation (JPG, PNG, WEBP, GIF; max 5 MB per image; max 4 attachments per report)
- Authenticated attachment retrieval
- Persistent local JSON store (no database installation needed)
- Complaint history, notifications, and audit events
- Socket.IO refresh events
- Rate limiting on login endpoint, Helmet security headers, CORS configuration

## 5. RBAC summary

| Role | Data scope | Main permissions |
|---|---|---|
| Resident | Own reports | Create, track, and reopen own resolved reports |
| Moderator | Assigned area | Review, verify, reject, and monitor area reports |
| Department officer | Assigned department | Review department reports, assign workers, update status |
| Field worker | Assigned tasks | Update assigned task progress and mark work resolved |
| Supervisor | Assigned department | Monitor work and update/close department reports |
| Emergency coordinator | Critical / safety reports | Coordinate critical incident status |
| Administrator | All community data | Manage users and roles, view reports and audit events |

The API applies authorization checks. Hiding a button in React is not the security boundary; direct API requests are checked too. This is an academic starter, so review and harden all policies before production use.

## 6. Main API routes

All routes except `/api/health` and `/api/auth/login` require a bearer token.

| Method | Route | Purpose |
|---|---|---|
| `GET` | `/api/health` | API health check |
| `POST` | `/api/auth/login` | Sign in and receive JWT |
| `POST` | `/api/auth/register` | Create a resident account (public registration always receives the Resident role) |
| `GET` | `/api/auth/me` | Current user |
| `GET` | `/api/meta` | Categories, departments, areas, roles |
| `GET` | `/api/dashboard` | Role-scoped overview statistics |
| `GET` | `/api/complaints` | Role-scoped complaint list with filters |
| `GET` | `/api/complaints/:id` | Complaint detail |
| `POST` | `/api/complaints` | Create complaint / emergency report (multipart form) |
| `PATCH` | `/api/complaints/:id/status` | Update complaint status |
| `POST` | `/api/complaints/:id/assign` | Assign a field worker |
| `POST` | `/api/complaints/:id/attachments` | Add evidence images to a report |
| `POST` | `/api/complaints/:id/feedback` | Submit resident resolution feedback |
| `GET` | `/api/team` | Available field workers in permitted scope |
| `GET` | `/api/notifications` | Current user's notifications |
| `PATCH` | `/api/notifications/:id/read` | Mark a notification read |
| `POST` | `/api/notifications/read-all` | Mark all current user's notifications read |
| `GET` | `/api/announcements` | Announcements for user's area |
| `GET` | `/api/admin/users` | Admin-only user list |
| `PATCH` | `/api/admin/users/:id/role` | Admin-only role update |
| `GET` | `/api/admin/audit` | Admin-only audit events |
| `GET` | `/api/files/:filename` | Authenticated attachment download |

## 7. Complaint lifecycle

`Submitted → Received → Under Review → Verified → Assigned → In Progress → Resolved → Closed`

Additional statuses include `On Hold`, `Rejected`, and `Reopened`. Status history stores the actor, timestamp, status, and optional note.

Critical reports are highlighted in the emergency desk and create notifications for configured emergency coordinators and administrators. Fixora provides internal reporting and coordination; it does **not** dispatch public ambulance, police, rescue, or fire services. People facing immediate danger should contact official emergency services directly.

## 8. Project structure

```text
Fixora/
├── client/
│   ├── index.html
│   ├── vite.config.js
│   ├── package.json
│   └── src/
│       ├── main.jsx
│       ├── App.jsx
│       ├── api.js
│       └── styles.css
├── server/
│   ├── package.json
│   ├── .vscode/             # VS Code tasks, launch config, recommendations
├── AI_CONTEXT.md        # Vibe-coding guide and AI project context
├── .env.example
│   ├── data/              # db.json generated on first start
│   ├── uploads/           # uploaded complaint images
│   └── src/
│       ├── index.js
│       └── store.js
├── .vscode/             # VS Code tasks, launch config, recommendations
├── AI_CONTEXT.md        # Vibe-coding guide and AI project context
├── .env.example
├── .gitignore
├── package.json
└── README.md
```

## 9. Useful commands

```bash
npm run dev       # Start frontend + backend in development
npm run build     # Build the frontend for production
npm start         # Start the API server
```

To run workspaces separately:

```bash
npm run dev --workspace server
npm run dev --workspace client
```

## 10. Reset demo data

Stop the server, then delete `server/data/db.json`. Restart with `npm run dev`. The database and original demo data will be recreated automatically. Uploaded images are stored in `server/uploads/`; delete those separately if you also want to clear attachments.

## 11. Production notes / known starter limitations

This is a complete, runnable academic MVP starter—not a production-certified emergency dispatch platform. Before real deployment:

- Replace the local JSON store with PostgreSQL or MySQL and add migrations/transactions.
- Set a strong private `JWT_SECRET`, configure HTTPS, and restrict `CLIENT_ORIGIN` to the real frontend domain.
- Add account invitation/verification, password reset, and stronger administrator onboarding.
- Add pagination, backups, retention policies, and structured server logging.
- Review every role/area/department policy with the actual society's governance rules.
- Use private object storage for attachments and malware scanning for uploads.
- Configure a trusted notification provider for email/SMS if needed.
- Integrate official emergency channels only with authorization and proper operational procedures.
- Consider a proper geocoding/map provider and validate user-supplied coordinates.

### Build and serve frontend

Run `npm run build`. This creates `client/dist`. For local preview, run `npm run preview --workspace client` in another terminal. The Express server will also serve `client/dist` automatically when that folder exists, so `npm start` can serve the built site and API together. Alternatively, host the frontend on a static host and forward `/api` and `/socket.io` to Express.

---

**Project:** Fixora — Smart Complaint Management System  
**Starter version:** 1.0.0  
**UI direction:** Friendly, contemporary, community-focused; forest green / ivory / coral (no blue).
