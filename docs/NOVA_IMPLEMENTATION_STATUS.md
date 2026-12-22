# Nova implementation status

## Latest enterprise transformation pass

- Added genuine `.xlsx`, `.xls` and multi-sheet workbook parsing through the vetted `xlsx` dependency.
- Added row-level quality classification, validation issue persistence, dataset type and reporting-period metadata.
- Added ChatGPT Go external intelligence ZIP packages under `GET /api/v1/reports/export/:packageType`; Nova does not claim automatic ChatGPT upload.
- Added filtered CSV/XLSX report downloads under `GET /api/v1/reports/:reportType`.
- Added saved import mapping templates and versioned migration `021_intelligence_exports.sql`.
- Added Meeting Command Center summary preview/confirmation for externally generated ChatGPT Go decisions and action items.
- Added enterprise-width AGM shell, desktop sidebar navigation, reports navigation and a distinct manager operations view.
- Added multi-sheet and date-filter unit coverage.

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
- Supabase migrations `020_meeting_intelligence.sql` and `021_intelligence_exports.sql` must be applied to the target workspace before live persistence, template, quality metadata or export workflows can be verified.
- ChatGPT Go remains an external workflow: Nova generates downloadable packages and specialised prompts; it does not upload data to ChatGPT automatically.
- Full customer/payment reconciliation, inventory modelling, PDF reporting and pixel-level browser verification remain outside this verified implementation unit.
- Representative Supabase data and credentials were unavailable, so persistence, login latency, and live import verification remain unverified.

## Run locally

- `npm install`
- `npm run dev:api`
- `npm run dev`
- Apply migrations using the repository workflow after configuring `backend/.env`.
