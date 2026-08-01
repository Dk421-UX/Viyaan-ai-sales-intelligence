-- Migration: Performance Metrics Standardization
-- 1. Add walk_ins and drops columns to employee_performance
ALTER TABLE employee_performance ADD COLUMN IF NOT EXISTS walk_ins INTEGER NOT NULL DEFAULT 0 CHECK (walk_ins >= 0);
ALTER TABLE employee_performance ADD COLUMN IF NOT EXISTS drops INTEGER NOT NULL DEFAULT 0 CHECK (drops >= 0);

-- 2. Migrate existing data from drop_walk_in to walk_ins (if any exists)
UPDATE employee_performance SET walk_ins = drop_walk_in WHERE drop_walk_in IS NOT NULL;

-- 3. Drop old columns
ALTER TABLE employee_performance DROP COLUMN IF EXISTS drop_walk_in;
ALTER TABLE employee_performance DROP COLUMN IF EXISTS revenue;
ALTER TABLE employee_performance DROP COLUMN IF EXISTS collections;

-- 4. Delete related entries from performance_detail that reference deleted KPIs
DELETE FROM performance_detail WHERE kpi_id IN (
  SELECT id FROM kpi_master WHERE category IN ('revenue', 'collections', 'drop_walk_in')
);

-- 5. Delete old KPI master configurations for revenue, collections, and drop_walk_in
DELETE FROM kpi_master WHERE category IN ('revenue', 'collections', 'drop_walk_in');

-- 6. Update check constraint on kpi_master category
ALTER TABLE kpi_master DROP CONSTRAINT IF EXISTS kpi_master_category_check;
ALTER TABLE kpi_master ADD CONSTRAINT kpi_master_category_check CHECK (
  category IN ('calls', 'meetings', 'site_visits', 're_visits', 'walk_ins', 'drops', 'rnr', 'bookings', 'follow_ups')
);

-- 7. Seed new default KPIs for Walk-ins and Drops for existing workspaces
INSERT INTO kpi_master (workspace_id, kpi_name, description, category, target_value, weight, unit, status)
SELECT id, 'Walk-ins', 'Client walk-ins to site', 'walk_ins', 2, 10, 'count', 'active'
FROM workspaces
ON CONFLICT (workspace_id, kpi_name) DO NOTHING;

INSERT INTO kpi_master (workspace_id, kpi_name, description, category, target_value, weight, unit, status)
SELECT id, 'Drops', 'Dropped clients / leads', 'drops', 1, 10, 'count', 'active'
FROM workspaces
ON CONFLICT (workspace_id, kpi_name) DO NOTHING;
