# Viyaan AI Backend

Production-grade Express + TypeScript API foundation aligned with the Viyaan AI architecture documents.

## Principles

- Voice-first sales intelligence operating system, not a CRM.
- Controllers only handle HTTP.
- Services own business workflows.
- Repositories own database access.
- Validators own request shape.
- Middleware owns authentication, authorization, workspace isolation, logging, rate limiting, and errors.
- Prompt files are versioned and independent.
- Customer Memory and Company Knowledge are separate modules and database tables.
- Backend returns text only; frontend owns voice provider selection.

## Run

1. Copy `backend/.env.example` to `backend/.env`.
2. Fill `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, and `SUPABASE_SECRET_KEY` plus Groq values as needed. Legacy `SUPABASE_ANON_KEY` and `SUPABASE_SERVICE_ROLE_KEY` names remain supported during migration.
3. Run `npm run dev:api`.

## Database

Apply `backend/database/migrations/001_initial_enterprise_schema.sql` in Supabase SQL editor or your migration runner.

The migration creates multi-tenant workspace tables, role/permission seed data, soft-delete columns, indexes, and baseline RLS policies.
