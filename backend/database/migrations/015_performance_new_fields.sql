-- Migration: Add new performance metrics fields and update KPI definitions
ALTER TABLE employee_performance ADD COLUMN IF NOT EXISTS re_visits INTEGER NOT NULL DEFAULT 0 CHECK (re_visits >= 0);
ALTER TABLE employee_performance ADD COLUMN IF NOT EXISTS rnr INTEGER NOT NULL DEFAULT 0 CHECK (rnr >= 0);
ALTER TABLE employee_performance ADD COLUMN IF NOT EXISTS drop_walk_in INTEGER NOT NULL DEFAULT 0 CHECK (drop_walk_in >= 0);

-- Update check constraint on kpi_master category
ALTER TABLE kpi_master DROP CONSTRAINT IF EXISTS kpi_master_category_check;
ALTER TABLE kpi_master ADD CONSTRAINT kpi_master_category_check CHECK (
  category IN ('calls', 'meetings', 'site_visits', 'bookings', 'revenue', 'collections', 'follow_ups', 're_visits', 'rnr', 'drop_walk_in')
);

-- Deactivate old KPIs for revenue and collections instead of deleting (maintains referential integrity)
UPDATE kpi_master SET status = 'inactive' WHERE category IN ('revenue', 'collections');

-- Seed new default KPIs
INSERT INTO kpi_master (workspace_id, kpi_name, description, category, target_value, weight, unit, status)
SELECT id, 'Re-Visits', 'Client re-visits to property', 're_visits', 1, 15, 'count', 'active'
FROM workspaces
ON CONFLICT (workspace_id, kpi_name) DO NOTHING;

INSERT INTO kpi_master (workspace_id, kpi_name, description, category, target_value, weight, unit, status)
SELECT id, 'RNR (Ring No Response)', 'Rings with no response', 'rnr', 10, 10, 'count', 'active'
FROM workspaces
ON CONFLICT (workspace_id, kpi_name) DO NOTHING;

INSERT INTO kpi_master (workspace_id, kpi_name, description, category, target_value, weight, unit, status)
SELECT id, 'Drop Walk-in', 'Dropped walk-in clients', 'drop_walk_in', 2, 10, 'count', 'active'
FROM workspaces
ON CONFLICT (workspace_id, kpi_name) DO NOTHING;
