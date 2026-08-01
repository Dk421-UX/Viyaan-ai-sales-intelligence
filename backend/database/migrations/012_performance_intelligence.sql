-- =============================================================================
-- Migration 012: Performance Intelligence Foundation
-- =============================================================================
-- SAFE TO RE-RUN: All DDL uses IF NOT EXISTS / IF EXISTS guards.
-- CONSTRAINT AWARE: Initial category constraint is intentionally broad enough
--   to be superseded by migrations 015 and 016 without conflicts.
--   The final authoritative constraint is set in 016_performance_metrics_standardization.sql
-- =============================================================================

-- ---------------------------------------------------------------------------
-- TABLE: kpi_master
-- ---------------------------------------------------------------------------
-- NOTE: The initial category constraint here is intentionally aligned with
-- the FINAL schema established by migration 016. This avoids constraint
-- violation when migrations 015/016 run on a database where 012 already
-- applied a narrower constraint. All categories used in seed data below
-- must exist in this list.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS kpi_master (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES workspaces(id),
  kpi_name TEXT NOT NULL,
  description TEXT,
  category TEXT NOT NULL,
  target_value NUMERIC NOT NULL CHECK (target_value >= 0),
  weight NUMERIC NOT NULL CHECK (weight >= 0),
  unit TEXT NOT NULL CHECK (unit IN ('count', 'amount', 'percentage')),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive')),
  effective_date DATE NOT NULL DEFAULT CURRENT_DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at TIMESTAMPTZ,
  UNIQUE (workspace_id, kpi_name)
);

-- Apply (or safely update) the category CHECK constraint.
-- We drop any existing version and recreate it with the FINAL allowed values
-- so that subsequent migrations 015/016 find the constraint already compatible.
ALTER TABLE kpi_master DROP CONSTRAINT IF EXISTS kpi_master_category_check;
ALTER TABLE kpi_master ADD CONSTRAINT kpi_master_category_check CHECK (
  category IN (
    'calls', 'meetings', 'site_visits', 'bookings',
    'follow_ups', 're_visits', 'rnr', 'walk_ins', 'drops'
  )
);

-- ---------------------------------------------------------------------------
-- TABLE: employee_performance
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS employee_performance (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES workspaces(id),
  employee_id UUID NOT NULL REFERENCES employees(id),
  date DATE NOT NULL,
  calls INTEGER NOT NULL DEFAULT 0 CHECK (calls >= 0),
  meetings INTEGER NOT NULL DEFAULT 0 CHECK (meetings >= 0),
  site_visits INTEGER NOT NULL DEFAULT 0 CHECK (site_visits >= 0),
  bookings INTEGER NOT NULL DEFAULT 0 CHECK (bookings >= 0),
  follow_ups INTEGER NOT NULL DEFAULT 0 CHECK (follow_ups >= 0),
  remarks TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at TIMESTAMPTZ,
  UNIQUE (workspace_id, employee_id, date)
);

-- Columns that were present in the original 012 but are removed by 016.
-- We add them only if they don't exist yet, so re-runs are safe.
-- Migration 016 will DROP these columns later — that DROP is idempotent too.
ALTER TABLE employee_performance ADD COLUMN IF NOT EXISTS revenue
  NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (revenue >= 0);
ALTER TABLE employee_performance ADD COLUMN IF NOT EXISTS collections
  NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (collections >= 0);

-- ---------------------------------------------------------------------------
-- TABLE: performance_scores
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS performance_scores (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES workspaces(id),
  employee_id UUID NOT NULL REFERENCES employees(id),
  period_type TEXT NOT NULL CHECK (period_type IN ('daily', 'weekly', 'monthly', 'quarterly', 'yearly')),
  period_start DATE NOT NULL,
  period_end DATE NOT NULL,
  overall_score NUMERIC(5,2) NOT NULL CHECK (overall_score >= 0 AND overall_score <= 100),
  kpi_breakdown JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (workspace_id, employee_id, period_type, period_start)
);

-- ---------------------------------------------------------------------------
-- INDEXES
-- ---------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_kpi_master_workspace
  ON kpi_master(workspace_id) WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_employee_performance_lookup
  ON employee_performance(workspace_id, employee_id, date) WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_performance_scores_lookup
  ON performance_scores(workspace_id, employee_id, period_type, period_start);

-- ---------------------------------------------------------------------------
-- ROW LEVEL SECURITY
-- ---------------------------------------------------------------------------
ALTER TABLE kpi_master ENABLE ROW LEVEL SECURITY;
ALTER TABLE employee_performance ENABLE ROW LEVEL SECURITY;
ALTER TABLE performance_scores ENABLE ROW LEVEL SECURITY;

-- kpi_master policies
DROP POLICY IF EXISTS kpi_master_workspace_select ON kpi_master;
CREATE POLICY kpi_master_workspace_select ON kpi_master
  FOR SELECT USING (workspace_id IN (SELECT current_workspace_ids()));

DROP POLICY IF EXISTS kpi_master_workspace_insert ON kpi_master;
CREATE POLICY kpi_master_workspace_insert ON kpi_master
  FOR INSERT WITH CHECK (workspace_id IN (SELECT current_workspace_ids()));

DROP POLICY IF EXISTS kpi_master_workspace_update ON kpi_master;
CREATE POLICY kpi_master_workspace_update ON kpi_master
  FOR UPDATE USING (workspace_id IN (SELECT current_workspace_ids()));

-- employee_performance policies
DROP POLICY IF EXISTS employee_performance_workspace_select ON employee_performance;
CREATE POLICY employee_performance_workspace_select ON employee_performance
  FOR SELECT USING (workspace_id IN (SELECT current_workspace_ids()));

DROP POLICY IF EXISTS employee_performance_workspace_insert ON employee_performance;
CREATE POLICY employee_performance_workspace_insert ON employee_performance
  FOR INSERT WITH CHECK (workspace_id IN (SELECT current_workspace_ids()));

DROP POLICY IF EXISTS employee_performance_workspace_update ON employee_performance;
CREATE POLICY employee_performance_workspace_update ON employee_performance
  FOR UPDATE USING (workspace_id IN (SELECT current_workspace_ids()));

-- performance_scores policies
DROP POLICY IF EXISTS performance_scores_workspace_select ON performance_scores;
CREATE POLICY performance_scores_workspace_select ON performance_scores
  FOR SELECT USING (workspace_id IN (SELECT current_workspace_ids()));

DROP POLICY IF EXISTS performance_scores_workspace_insert ON performance_scores;
CREATE POLICY performance_scores_workspace_insert ON performance_scores
  FOR INSERT WITH CHECK (workspace_id IN (SELECT current_workspace_ids()));

DROP POLICY IF EXISTS performance_scores_workspace_update ON performance_scores;
CREATE POLICY performance_scores_workspace_update ON performance_scores
  FOR UPDATE USING (workspace_id IN (SELECT current_workspace_ids()));

-- ---------------------------------------------------------------------------
-- SEED DEFAULT KPIs
-- Only seeds categories that survive through migration 016 (the final schema).
-- Categories 'revenue', 'collections', and 'drop_walk_in' are intentionally
-- excluded here because migration 016 deletes them.
-- ---------------------------------------------------------------------------

-- Calls
INSERT INTO kpi_master (workspace_id, kpi_name, description, category, target_value, weight, unit, status)
SELECT id, 'Calls', 'Daily phone interactions with clients', 'calls', 30, 15, 'count', 'active'
FROM workspaces
ON CONFLICT (workspace_id, kpi_name) DO NOTHING;

-- Meetings
INSERT INTO kpi_master (workspace_id, kpi_name, description, category, target_value, weight, unit, status)
SELECT id, 'Meetings', 'Scheduled face-to-face or video meetings', 'meetings', 3, 20, 'count', 'active'
FROM workspaces
ON CONFLICT (workspace_id, kpi_name) DO NOTHING;

-- Site Visits
INSERT INTO kpi_master (workspace_id, kpi_name, description, category, target_value, weight, unit, status)
SELECT id, 'Site Visits', 'Client property tours arranged', 'site_visits', 1, 15, 'count', 'active'
FROM workspaces
ON CONFLICT (workspace_id, kpi_name) DO NOTHING;

-- Bookings
INSERT INTO kpi_master (workspace_id, kpi_name, description, category, target_value, weight, unit, status)
SELECT id, 'Bookings', 'New bookings closed', 'bookings', 1, 20, 'count', 'active'
FROM workspaces
ON CONFLICT (workspace_id, kpi_name) DO NOTHING;

-- Customer Follow-ups
INSERT INTO kpi_master (workspace_id, kpi_name, description, category, target_value, weight, unit, status)
SELECT id, 'Customer Follow-ups', 'Regular follow-up calls or updates', 'follow_ups', 10, 15, 'count', 'active'
FROM workspaces
ON CONFLICT (workspace_id, kpi_name) DO NOTHING;
