# Nova implementation status

## Implemented

- Preserved existing authentication, role checks, CRM modules, lazy workspace loading, and user edits.
- Added deterministic sales mapping, CSV parsing, duplicate detection, missing-value inspection, conversion rates, booking value, collected revenue calculations, and project/employee/source grouping.
- Added manager-only APIs: `POST /api/v1/sales-intelligence/preview`, `POST /api/v1/sales-intelligence/import`, `GET /api/v1/sales-intelligence/imports`, and `GET /api/v1/sales-intelligence/summary`.
- Added confirmed import persistence with SHA-256 file idempotency, row provenance, source row numbers, raw and mapped JSON, import status, counts, and duplicate skipping.
- Added non-destructive migration `backend/database/migrations/019_sales_intelligence_imports.sql`.
- Added `src/views/SalesIntelligence.jsx` and AGM navigation integration.
- Added backend tests for quoted CSV parsing, mapping, duplicate detection, and financial metric separation.

## Verification

- `npm run test:api`: passed, 9 test files and 48 tests.
- `npm run build:api`: passed.
- `npm run build`: passed.
- Existing API tests verify health, authentication failures, workspace protection, and RBAC. New persistence endpoints were type checked but not executed against a configured Supabase workspace.

## Configuration and blockers

- Backend requires existing Supabase variables in `backend/.env` and migration `019_sales_intelligence_imports.sql`.
- Supabase configuration now prefers `SUPABASE_PUBLISHABLE_KEY` for user-context clients and `SUPABASE_SECRET_KEY` for trusted backend clients; legacy key names remain compatibility fallbacks.
- No spreadsheet parser is installed in this environment. The endpoint explicitly accepts CSV and rejects XLSX/XLS with a clear error; install and lock a vetted parser such as `xlsx` before enabling those formats.
- AI, meetings, rich exports, and full project/customer analytics remain outside this verified implementation unit.
- Representative Supabase data and credentials were unavailable, so persistence, login latency, and live import verification remain unverified.

## Run locally

- `npm install`
- `npm run dev:api`
- `npm run dev`
- Apply migrations using the repository workflow after configuring `backend/.env`.
