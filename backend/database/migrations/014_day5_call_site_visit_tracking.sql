-- Migration: Day 5 Call & Site Visit Tracking
CREATE TABLE IF NOT EXISTS customer_calls (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES workspaces(id),
  customer_id UUID NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  employee_id UUID NOT NULL REFERENCES employees(id),
  phone TEXT NOT NULL,
  start_time TIMESTAMPTZ NOT NULL,
  end_time TIMESTAMPTZ NOT NULL,
  duration_seconds INTEGER NOT NULL,
  purpose TEXT,
  outcome TEXT,
  follow_up_required BOOLEAN DEFAULT false,
  verification_status TEXT NOT NULL DEFAULT 'pending' CHECK (verification_status IN ('pending', 'verified', 'rejected', 'flagged')),
  verified_by UUID REFERENCES employees(id),
  verified_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS customer_site_visits (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES workspaces(id),
  customer_id UUID NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  employee_id UUID NOT NULL REFERENCES employees(id),
  property_project_name TEXT, -- e.g. Nova Edens
  visit_time TIMESTAMPTZ NOT NULL,
  visit_duration_minutes INTEGER,
  notes TEXT,
  gps_latitude NUMERIC(9,6),
  gps_longitude NUMERIC(9,6),
  geo_accuracy_meters NUMERIC,
  photo_proof_url TEXT,
  customer_signature_url TEXT,
  verification_status TEXT NOT NULL DEFAULT 'pending' CHECK (verification_status IN ('pending', 'verified', 'rejected', 'flagged')),
  verified_by UUID REFERENCES employees(id),
  verified_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_customer_calls_cust ON customer_calls(customer_id);
CREATE INDEX IF NOT EXISTS idx_customer_calls_emp ON customer_calls(employee_id);
CREATE INDEX IF NOT EXISTS idx_customer_site_visits_cust ON customer_site_visits(customer_id);
CREATE INDEX IF NOT EXISTS idx_customer_site_visits_emp ON customer_site_visits(employee_id);

-- Enable RLS
ALTER TABLE customer_calls ENABLE ROW LEVEL SECURITY;
ALTER TABLE customer_site_visits ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS customer_calls_select ON customer_calls;
CREATE POLICY customer_calls_select ON customer_calls FOR SELECT USING (workspace_id IN (SELECT current_workspace_ids()));
DROP POLICY IF EXISTS customer_calls_insert ON customer_calls;
CREATE POLICY customer_calls_insert ON customer_calls FOR INSERT WITH CHECK (workspace_id IN (SELECT current_workspace_ids()));
DROP POLICY IF EXISTS customer_calls_update ON customer_calls;
CREATE POLICY customer_calls_update ON customer_calls FOR UPDATE USING (workspace_id IN (SELECT current_workspace_ids()));

DROP POLICY IF EXISTS customer_site_visits_select ON customer_site_visits;
CREATE POLICY customer_site_visits_select ON customer_site_visits FOR SELECT USING (workspace_id IN (SELECT current_workspace_ids()));
DROP POLICY IF EXISTS customer_site_visits_insert ON customer_site_visits;
CREATE POLICY customer_site_visits_insert ON customer_site_visits FOR INSERT WITH CHECK (workspace_id IN (SELECT current_workspace_ids()));
DROP POLICY IF EXISTS customer_site_visits_update ON customer_site_visits;
CREATE POLICY customer_site_visits_update ON customer_site_visits FOR UPDATE USING (workspace_id IN (SELECT current_workspace_ids()));
