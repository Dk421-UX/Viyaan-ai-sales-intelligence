# Repository Inventory — NOVA Sales Intelligence (Viyaan AI)

**Audit Phase:** Phase 0 — Environment and Repository Verification  
**Inspection Date:** 2026-12-20  
**Repository Local Path:** `Viyaan-Development/Viyaan-ai-sales-intelligence`  
**Git Remote (`origin`):** `https://github.com/Dk421-UX/Viyaan-ai-sales-intelligence.git`

---

## 1. Git & Environment Verification

| Property | Verified Value |
|---|---|
| Active Branch | `feature/sales-intelligence-upgrade` |
| Local Branches | `feature/sales-intelligence-upgrade` (HEAD), `main` |
| Remote Branches | `origin/main`, `origin/feature/agm-gps-visibility` |
| Working Tree Status (pre-audit) | Clean (`nothing to commit, working tree clean`) |
| Latest Commit | `0b4e1f8` — `explorer button added` |
| Node.js Runtime | `v24.13.1` (Dockerfile targets `node:20-alpine`) |
| npm Version | `11.8.0` |
| Package Manager / Lockfile | npm (`package-lock.json`, 204,371 bytes); single monorepo-style root `package.json` |
| Backend TypeScript Check (`npx tsc -p backend/tsconfig.json --noEmit`) | Passed (exit code `0`) |
| Existing Unit/Mocked API Test Suite (`npm run test:api`) | Passed (`8` test files, `44` tests passed; excludes `live.test.ts`) |
| Active Local Dev Servers (ports `3000`, `4000`) | None running |

---

## 2. Environment Configuration Status

> **Security Note:** No secret values, passwords, API keys, or connection strings are reproduced in this inventory.

| File | Present | Tracked in Git | Purpose / Status |
|---|---|---|---|
| `.env.development` | Yes | Yes (intentional per `.gitignore`) | Sets public `VITE_API_URL` (`http://localhost:4000/api/v1`) |
| `.env.production` | Yes | Yes (intentional per `.gitignore`) | Sets public `VITE_API_URL` (Render backend URL) |
| `backend/.env.example` | Yes | Yes | Template defining 15 backend variables (`SUPABASE_*`, `GROQ_*`, `FRONTEND_ORIGIN`, etc.). Missing `INTERNAL_SESSION_SECRET`, `DATABASE_URL`, and `SEED_DEFAULT_USER` despite backend/scripts referencing them. |
| `.env` (root) | **No** | Ignored | Absent |
| `backend/.env` | **No** | Ignored | **Absent — blocks local backend startup (`npm run dev:api`), live DB tests (`vitest.live.config.ts`), and migrations (`npm run migrate`)** |
| `.env.local` | No | Ignored | Absent |

### Environment Variables Referenced by Backend (`backend/src/config/env.ts`)
- **Required (process exits with ZodError if missing):** `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`
- **Optional / Defaulted:** `NODE_ENV` (`development`), `API_PORT` (`4000`), `API_VERSION` (`v1`), `FRONTEND_ORIGIN` (`http://localhost:3000,http://127.0.0.1:3000`), `GROQ_API_KEY`, `GROQ_MODEL` (`llama-3.3-70b-versatile`), `DEFAULT_AI_PROVIDER` (`groq`), `INTERNAL_SESSION_SECRET` (min 32 chars; falls back to `SUPABASE_SERVICE_ROLE_KEY`), `AI_TIMEOUT_MS` (`20000`), `AI_MAX_RETRIES` (`2`), `SEED_DEFAULT_USER` (`false`), `RATE_LIMIT_WINDOW_MS` (`60000`), `RATE_LIMIT_MAX` (`120`), `LOG_LEVEL` (`info`).
- **Referenced by Migration Script (`scripts/migrate.mjs`) Only:** `DATABASE_URL` (PostgreSQL connection URI, not validated in `env.ts` and not listed in `backend/.env.example`).

---

## 3. Package Scripts (`package.json`)

| Script | Command | Role |
|---|---|---|
| `dev` | `vite` | Starts React frontend dev server on port `3000` |
| `dev:api` | `tsx watch backend/src/server.ts` | Starts Express + TypeScript backend in watch mode on `API_PORT` (`4000`) |
| `build` | `vite build` | Builds frontend bundle into `dist/` |
| `build:api` | `tsc -p backend/tsconfig.json && node scripts/copy-prompts.mjs` | Compiles backend to `backend/dist/` and copies prompt `.md` files |
| `start:api` | `node backend/dist/server.js` | Runs compiled backend (also serves `dist/` static SPA fallback) |
| `test:api` | `vitest run --config backend/vitest.config.ts` | Runs mocked/unit Vitest suite (excludes `live.test.ts`) |
| `migrate` | `node scripts/migrate.mjs` | Executes SQL files in `backend/database/migrations/` using `pg` and `DATABASE_URL` |
| `seed:demo` | `node scripts/seed-demo.mjs` | Seeds demo data |
| `purge:demo` | `node scripts/purge-demo-data.mjs` | Purges demo data |
| `seed:projects` | `node scripts/seed-nova-projects.mjs` | Seeds Nova Lifespace project records |
| `preview` | `vite preview` | Previews built frontend |

---

## 4. Directory & Module Inventory

### 4.1 Top-Level Layout
- `src/` — React 18 SPA frontend (JavaScript/JSX, Vite 5, no React Router — state-driven views + `window.location` checks)
- `backend/` — Express 4 + TypeScript 5.6 API server, Supabase PostgreSQL client, 18 SQL migrations
- `public/` — Static assets (`manifest.json`, `sw.js` PWA service worker, `nova_logo.png`, `viyaan_logo.png`)
- `scripts/` — Operational Node.js ESM scripts (migrations, seeding, E2E, knowledge indexing, table checks)
- `scratch/` — Ad-hoc developer test scripts (`21` files) and brochure PNG pages (`8` files) committed to repository
- `runtime-logs/` — Committed test audio `.webm`, transcripts `.txt`, and JSON ingestion responses (`14` files)

### 4.2 Frontend (`src/`)

| Category | Files |
|---|---|
| Entry & Shell | `src/main.jsx`, `src/App.jsx` |
| API & Session Utilities | `src/lib/api.js` |
| Context Providers | `src/context/SalesContext.jsx`, `src/context/AIContext.jsx`, `src/context/ThemeContext.jsx` |
| Authentication View | `src/views/Authentication.jsx` |
| Core Employee Views | `src/views/HomeWorkspace.jsx`, `src/views/CustomerDirectory.jsx`, `src/views/CustomerPage.jsx`, `src/views/ConversationPage.jsx`, `src/views/ConversationTimeline.jsx`, `src/views/TaskDirectory.jsx`, `src/views/PerformanceDashboard.jsx`, `src/views/ProfessionalProfile.jsx`, `src/views/ProjectWorkspace.jsx`, `src/views/Settings.jsx`, `src/views/UniversalSearch.jsx` |
| Admin View | `src/views/AdminControlCenter.jsx` |
| AGM Workspace | `src/views/AgmWorkspace.jsx`, `src/agm/AgmWorkspaceLayout.jsx`, `src/agm/hooks/useAgmWorkspace.js`, `src/agm/utils.jsx`, `src/agm/tabs/` (`AgmDashboard.jsx`, `AgmProfiles.jsx`, `AgmSettings.jsx`, `AgmTeamEntries.jsx`, `AgmTeamMembers.jsx`), `src/agm/overlays/` (`AgmProfileDrawer.jsx`, `AgmSupportModal.jsx`) |
| Customer Pulse (Public & QR) | `src/customer-pulse/CustomerPulsePublicPage.jsx`, `src/customer-pulse/CustomerPulseQrModal.jsx` |
| Shared Components | `src/components/EmployeeTeamSelection.jsx`, `src/components/Logos.jsx`, `src/components/PlotExplorerButton.jsx`, `src/components/VoiceAssistant.jsx` |
| Styles & Static Data | `src/styles/design-tokens.css`, `src/styles/agm-workspace.css`, `src/data/extracted-knowledge.json`, `src/data/knowledge-schema.json` |

### 4.3 Backend (`backend/src/`)

| Layer | Files |
|---|---|
| Bootstrap & Routing | `server.ts`, `app.ts`, `routes/api.router.ts` |
| Configuration | `config/env.ts`, `config/logger.ts`, `config/supabase.ts` |
| Middleware | `middleware/auth.ts`, `middleware/authorization.ts`, `middleware/workspace.ts`, `middleware/validate.ts`, `middleware/async-handler.ts`, `middleware/error-handler.ts`, `middleware/not-found.ts`, `middleware/request-id.ts` |
| Shared Repositories & Utils | `repositories/supabase-repository.ts`, `repositories/repository-result.ts`, `utils/internal-session-token.ts`, `utils/api-response.ts`, `utils/errors.ts`, `utils/pagination.ts`, `utils/seed.ts`, `utils/storage.ts`, `types/api.ts`, `types/auth.ts` |
| Domain Modules (`modules/`) | `auth`, `admin`, `workspaces`, `employees`, `customers`, `projects`, `conversations`, `conversation-intelligence`, `knowledge`, `knowledge-ingestion`, `memory`, `tasks`, `ai` (with `prompts/` and `providers/groq.provider.ts`), `professional-profile`, `agm-teams`, `agm-workspace`, `performance`, `customer-pulse` (18 modules total) |

### 4.4 Database Migrations (`backend/database/migrations/`)
18 sequential SQL migrations (`001` through `018`):
- `001_initial_enterprise_schema.sql` — Core tables (`workspaces`, `roles`, `employees`, `employee_workspace_roles`, `projects`, `customers`, `conversations`, `customer_memory`, `knowledge_documents`, `knowledge_chunks`, `tasks`, `notifications`, `audit_logs`, `ai_logs`) + RLS policies
- `002_intelligence_memory_knowledge_ingestion.sql` — Knowledge objects and ingestion
- `003_pgvector_semantic_search.sql` — pgvector embeddings & semantic search
- `004_audio_recording_support.sql` — Audio storage columns
- `005_employee_identity_system.sql` — Employee identity columns (`employee_code`, `designation`, `department`, `branch`, `last_login`)
- `006_admin_security_system.sql` — `administrators` and `admin_audit_logs` tables (+ default admin seed)
- `007_project_structured_data.sql` through `009_project_workspace_relations.sql` — Project structured data, assets, relations
- `010_professional_profile_module.sql` — Professional profile schema
- `011_agm_hierarchy_and_teams.sql` — `agm_teams` and `employees.agm_team_id`
- `012_performance_intelligence.sql` through `016_performance_metrics_standardization.sql` — Performance & sales intelligence tracking
- `017_customer_pulse_phase1.sql` & `018_customer_pulse_orphan_protection.sql` — Customer Pulse survey tables & orphan triggers

### 4.5 Tests & Deployment Configuration
- **Automated Tests (9 files total; 8 run by `test:api`, 1 live DB test excluded):**
  - `backend/src/app.test.ts`
  - `backend/src/integration.test.ts`
  - `backend/src/rbac.test.ts`
  - `backend/src/live.test.ts` (requires live Supabase via `vitest.live.config.ts`)
  - `backend/src/modules/conversation-intelligence/conversation-parser.service.test.ts`
  - `backend/src/modules/conversations/conversation.service.test.ts`
  - `backend/src/modules/customer-pulse/customer-pulse.service.test.ts`
  - `backend/src/modules/performance/funnel-rules.test.ts`
  - `backend/src/modules/performance/performance-calculator.test.ts`
  - **Frontend tests:** None present.
- **Deployment Files:**
  - `vercel.json` — SPA rewrite (`/(.*) -> /index.html`) for frontend hosting
  - `Dockerfile` — Multi-stage `node:20-alpine` build serving both Express API and static frontend `dist/` on port `4000`
  - `docker-compose.yml` — Local `pgvector/pgvector:pg16` + `api` service definition (contains placeholder values and outdated `GEMINI_API_KEY` env vars instead of `GROQ_API_KEY`)
- **Existing Documentation:** `README.md` (35 bytes), `backend/README.md` (1,058 bytes). No `docs/` directory existed prior to this audit.
