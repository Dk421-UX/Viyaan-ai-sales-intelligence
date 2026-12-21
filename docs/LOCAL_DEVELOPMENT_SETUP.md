# Viyaan AI — Local Development Setup Guide (Windows)

This guide documents how to run the existing **Viyaan AI — Sales Intelligence & Operating System** locally on Windows (PowerShell and Command Prompt), verified against the repository's actual source code.

---

## 1. Project Directory Structure

This repository uses a **single root `package.json`** that manages both the React/Vite frontend and the Express/TypeScript backend:

```text
Viyaan-ai-sales-intelligence/
├── package.json                    # Shared dependencies & scripts for both frontend and backend
├── vite.config.js                  # Frontend dev server config (port 3000)
├── .env.development                # Public frontend dev API URL (VITE_API_URL=http://localhost:4000/api/v1)
├── .env.production                 # Public frontend prod API URL (do not modify for local dev)
├── index.html                      # Frontend HTML entry point
├── src/                            # React 18 frontend source
│   ├── lib/api.js                  # Centralized API_BASE_URL and session helpers
│   ├── views/Authentication.jsx    # Employee & Admin login UI
│   └── ...
├── backend/                        # Express + TypeScript backend source (no separate package.json)
│   ├── .env.example                # Backend environment template
│   ├── .env                        # Local backend secrets (git-ignored — you must create this)
│   ├── tsconfig.json               # Backend TypeScript config
│   ├── database/migrations/        # 18 SQL migration files (001–018)
│   └── src/
│       ├── server.ts               # Backend entry point (listens on API_PORT, default 4000)
│       ├── app.ts                  # Express app, CORS, /health, /api/v1 mount
│       ├── config/env.ts           # Zod environment validation
│       ├── config/supabase.ts      # Supabase JS clients (supabaseAnon, supabaseAdmin)
│       └── routes/api.router.ts    # API route mounting
├── scripts/                        # Utility scripts (migrate.mjs, seed-demo.mjs, etc.)
├── docker-compose.yml              # Optional container config (Postgres + API; still needs Supabase credentials)
├── Dockerfile                      # Production container build (Node 20 Alpine)
└── vercel.json                     # Production frontend SPA rewrite config
```

---

## 2. Required Software Versions

- **Node.js:** v20+ (Dockerfile uses `node:20-alpine`; verified locally on Node `v24.13.1`)
- **npm:** v10+ (verified locally on npm `11.8.0`)
- **Database:** A **Supabase** project (cloud Supabase project for development, or a local Supabase stack via Supabase CLI + Docker Desktop).
  - Note: All backend runtime queries use `@supabase/supabase-js` (Supabase PostgREST & Auth APIs), not a raw PostgreSQL socket. A standalone Postgres container alone cannot satisfy `SUPABASE_URL`.

---

## 3. Dependency Installation Commands

All frontend and backend packages are installed from the **repository root** (there is no `backend/package.json`):

**PowerShell / Command Prompt:**
```powershell
npm install
```

---

## 4. Environment Configuration Requirements

### Frontend (already configured)
- `.env.development` is committed to the repository and already sets:
  ```env
  VITE_API_URL=http://localhost:4000/api/v1
  ```
- No frontend `.env` edits are required for standard local development.
- Do **not** modify `.env.production`.

### Backend (required — must be created locally)
The backend loads environment variables from root `.env` and `backend/.env` (both are git-ignored). Without `backend/.env`, the backend will exit immediately on startup.

1. Copy the template:
   - **PowerShell:**
     ```powershell
     Copy-Item backend\.env.example backend\.env
     ```
   - **Command Prompt (cmd):**
     ```cmd
     copy backend\.env.example backend\.env
     ```

2. Open `backend/.env` and configure the required variables (use a **development/staging** Supabase project — never copy production secrets):

| Variable | Required? | Purpose | Default / Example |
|---|---|---|---|
| `NODE_ENV` | Optional | Runtime mode (`development` enables permissive local CORS) | `development` |
| `API_PORT` | Optional | Express listening port | `4000` |
| `API_VERSION` | Optional | API URL prefix (`/api/<version>`) | `v1` |
| `FRONTEND_ORIGIN` | Optional | Allowed CORS origin(s), comma-separated | `http://localhost:3000,http://127.0.0.1:3000` |
| `SUPABASE_URL` | **Required** | Supabase Project URL (Dashboard → Project Settings → API) | `https://<project-ref>.supabase.co` |
| `SUPABASE_ANON_KEY` | **Required** | Supabase `anon` / public key | `<your-dev-anon-key>` |
| `SUPABASE_SERVICE_ROLE_KEY` | **Required** | Supabase `service_role` key (server-side only; never expose to browser) | `<your-dev-service-role-key>` |
| `INTERNAL_SESSION_SECRET` | Recommended | ≥32-char random string for signing employee session tokens (falls back to `SUPABASE_SERVICE_ROLE_KEY` if omitted) | `<32+-char-random-string>` |
| `GROQ_API_KEY` | Optional (needed for AI features) | Groq API key for conversation analysis | `<your-groq-api-key>` |
| `DATABASE_URL` | Only for `npm run migrate` | Direct Postgres connection string used by `scripts/migrate.mjs` | `postgres://postgres:<pw>@db.<ref>.supabase.co:6543/postgres?sslmode=require` |

---

## 5. Database Startup Instructions

- **Using a hosted development Supabase project (recommended / matches repo design):**
  - No local database service needs to be started on your machine.
  - Ensure the 18 SQL migrations in `backend/database/migrations/` (`001_initial_enterprise_schema.sql` through `018_customer_pulse_orphan_protection.sql`) have been applied to your Supabase project.
  - To apply pending migrations safely (tracked in `schema_migrations`, non-destructive):
    1. Add `DATABASE_URL` to `backend/.env`.
    2. Run:
       ```powershell
       npm run migrate
       ```
- **Using Docker Compose:**
  - `docker-compose.yml` defines a `postgres` (`pgvector/pgvector:pg16`) service and an `api` service, but the `api` service still requires valid `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY`. Running `docker compose up postgres` alone will not provide the Supabase HTTP API that the backend requires.

---

## 6. Backend Startup Command

Open **Terminal 1** in the repository root and run:

```powershell
npm run dev:api
```

*(Runs `tsx watch backend/src/server.ts`.)*

Expected startup log:
```text
Viyaan AI backend API started (port: 4000)
```

Verify the backend is healthy:
- **PowerShell:**
  ```powershell
  Invoke-RestMethod http://localhost:4000/health
  ```
- **Command Prompt (cmd) / curl:**
  ```cmd
  curl http://localhost:4000/health
  ```
Expected response: `{"ok":true,"data":{"status":"healthy"}}`.

---

## 7. Frontend Startup Command

Open **Terminal 2** in the repository root and run:

```powershell
npm run dev
```

*(Runs `vite`, configured on port `3000` in `vite.config.js`.)*

---

## 8. Local URLs

| Service | URL |
|---|---|
| Frontend (React + Vite) | `http://localhost:3000` |
| Backend Base | `http://localhost:4000` |
| Backend Health Check | `http://localhost:4000/health` |
| Backend API Base | `http://localhost:4000/api/v1` |
| Employee Login Endpoint | `POST http://localhost:4000/api/v1/employees/session` |

---

## 9. Troubleshooting Instructions

- **"Unable to reach the Viyaan API server (http://localhost:4000/api/v1)"**
  - The backend is not running on port 4000. Start Terminal 1 (`npm run dev:api`) and confirm `http://localhost:4000/health` responds `200 OK`.
- **"Viyaan AI backend cannot start: invalid or missing environment configuration"**
  - `backend/.env` is missing or missing one of `SUPABASE_URL`, `SUPABASE_ANON_KEY`, or `SUPABASE_SERVICE_ROLE_KEY`. Create `backend/.env` from `backend/.env.example` and fill in those three values.
- **Port 4000 or 3000 already in use on Windows**
  - Find the process ID:
    ```cmd
    netstat -ano | findstr :4000
    ```
  - Stop it (replace `<PID>`):
    ```cmd
    taskkill /PID <PID> /F
    ```
- **Login returns `500` after backend starts**
  - Check Terminal 1 logs. Usually indicates an unreachable `SUPABASE_URL`, invalid Supabase keys, or unapplied migrations in the target Supabase database.
- **CORS errors in browser DevTools**
  - Ensure `NODE_ENV=development` and `FRONTEND_ORIGIN=http://localhost:3000` in `backend/.env`.

---

## 10. How to Stop Both Services

1. Focus **Terminal 1** (backend) and press `Ctrl + C` (confirm `Y` if prompted in cmd).
2. Focus **Terminal 2** (frontend) and press `Ctrl + C` (confirm `Y` if prompted in cmd).
