# Authentication Fix Report — Employee Login "Failed to fetch"

Date: 2026-12-21 · Environment: local development

## 1. Original problem

On `http://localhost:3000`, submitting the Employee Login form (**Open Workspace**) shows `Failed to fetch`.

## 2. Root cause

**The backend API is not running, because it crashes at startup: `backend/.env` does not exist.**

Evidence chain:

1. `src/views/Authentication.jsx` → `handleEmployeeLogin` calls `fetch(`${API_BASE_URL}/employees/session`)`.
   `API_BASE_URL` comes from `.env.development` → `VITE_API_URL=http://localhost:4000/api/v1` (correct).
2. Nothing was listening on port 4000 (`GET http://localhost:4000/health` → *Unable to connect*; `netstat` shows no listener).
3. Starting the backend (`tsx backend/src/server.ts`, same as `npm run dev:api`) exits immediately with a `ZodError` from
   `backend/src/config/env.ts`: `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` are **Required** but undefined.
   No `.env` / `backend/.env` file exists anywhere in the repo (only `backend/.env.example`); both are git-ignored, so they are not in history.
4. When the API port refuses the connection, the browser's `fetch()` rejects with `TypeError: Failed to fetch`, and the login
   handler displayed `err.message` verbatim.

Causes investigated and **ruled out** (with runtime evidence, backend started with placeholder, non-secret values on port 4100):

| Candidate | Result |
|---|---|
| Wrong API URL / port | Ruled out — frontend targets `localhost:4000/api/v1`, backend defaults to `API_PORT=4000`, version `v1` |
| Route mismatch / endpoint missing | Ruled out — `POST /api/v1/employees/session` exists (public, before `authenticate`) |
| CORS | Ruled out — preflight from `Origin: http://localhost:3000` → `204`, `Access-Control-Allow-Origin: http://localhost:3000` |
| Payload mismatch | Ruled out — frontend sends `name, position, department, office, deviceId, employeeId, forceCreate`, matching `employeeSessionSchema`; missing `name` → `400` |
| Proxy / Docker | Not used for `npm run dev`; Vite has no proxy and calls the API directly |
| Database | Backend uses **Supabase** (supabase-js, PostgREST) — unreachable without credentials. With a placeholder URL the session request returns `500` (`getaddrinfo ENOTFOUND`), confirming the only remaining dependency is the Supabase connection |

## 3. Files inspected

Frontend: `src/views/Authentication.jsx`, `src/lib/api.js`, `src/App.jsx`, `vite.config.js`, `.env.development`, `.env.production`, `package.json`.
Backend: `backend/src/server.ts`, `app.ts`, `config/env.ts`, `config/supabase.ts`, `routes/api.router.ts`, `middleware/auth.ts`,
`modules/auth/*`, `modules/employees/{routes,validators,controller,service}.ts`, `utils/internal-session-token.ts`,
`backend/.env.example`, `backend/vitest.config.ts`, `docker-compose.yml`, `.gitignore`, `README.md`.

## 4. Files modified (smallest safe changes; no architecture/UI change)

| File | Change |
|---|---|
| `backend/src/config/env.ts` | `envSchema.parse` → `safeParse`. On failure, throws a clear error listing the **names** of missing/invalid variables (never values) and pointing to `backend/.env.example`. Behaviour on valid config is unchanged. |
| `src/views/Authentication.jsx` | Added `describeLoginError()`. A network-level fetch failure (`TypeError: Failed to fetch` / `NetworkError` / `Load failed`) now shows *"Unable to reach the Viyaan API server (…). Please make sure the backend is running…"*. Server-provided error messages (400/401/503) are shown as before. Applied to employee, admin login and admin setup handlers. No layout/styling changes. |
| `docs/authentication-fix-report.md` | This report. |

No authentication logic, role/permission mapping, protected routes, session token, or "Remember this device" code was changed.

## 5. Database changes

None. No migrations run, no records created or deleted.

## 6. Tests performed

| Test | Result | Evidence |
|---|---|---|
| Backend startup (no `backend/.env`) | ❌ Fails — **root cause reproduced**; now prints actionable message | ZodError → new message listing the 3 missing vars |
| Backend startup (placeholder env, port 4100) | ✅ Starts, `/health` → 200 | runtime probe |
| CORS preflight from `localhost:3000` | ✅ 204, correct ACAO | runtime probe |
| Missing required field (`name`) | ✅ 400 validation error | runtime probe |
| Login API with DB | ⚠️ 500 with placeholder DB (expected) | `ENOTFOUND` from Supabase client |
| Backend TypeScript check (`tsc --noEmit`) | ✅ exit 0 | |
| Backend unit/integration tests (`vitest`) | ✅ 8 files, 44 tests passed (incl. RBAC/auth tests) | |
| Frontend production build (`vite build`) | ✅ builds | |
| Database connection | **UNVERIFIED** — Supabase credentials not available | |
| Valid employee login → workspace opens | **UNVERIFIED** — needs real Supabase | |
| Invalid employee details / session persistence / Remember device / logout / refresh / protected routes in browser | **UNVERIFIED end-to-end** — code reviewed only (unchanged); requires a running backend with DB | |

## 7. Remaining issues / what is missing

- **Required, not invented:** a `backend/.env` with real values for `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`
  (Supabase dashboard → Project Settings → API). Recommended: `INTERNAL_SESSION_SECRET` (≥32 chars; otherwise the service-role key is
  used to sign employee session tokens). Optional: `GROQ_API_KEY` for AI features.
- The Supabase schema in `backend/database/migrations/` must already be applied to that project (not verified).
- Note (design, not changed): employee login is name + designation based; an unknown name creates a new employee record on first login
  (`createOrLoadEmployeeSession`). This is the existing intended behaviour.

## 8. Manual steps to run the application

1. `copy backend\.env.example backend\.env` and fill in the Supabase values (do not commit this file — it is git-ignored).
2. Terminal 1: `npm run dev:api` → expect log `Viyaan AI backend API started` on port 4000; check `http://localhost:4000/health`.
3. Terminal 2: `npm run dev` → open `http://localhost:3000`.
4. Enter name + designation → **Open Workspace**. In DevTools → Network, `POST /api/v1/employees/session` should return `201`.
