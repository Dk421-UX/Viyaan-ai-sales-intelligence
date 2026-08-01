-- Migration: Day 5 performance and customer sales intelligence tables
ALTER TABLE employee_performance ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved'));
ALTER TABLE employee_performance ADD COLUMN IF NOT EXISTS last_edited_by UUID REFERENCES employees(id);
ALTER TABLE employee_performance ADD COLUMN IF NOT EXISTS last_edited_at TIMESTAMPTZ;

-- 1. PERFORMANCE DETAIL
CREATE TABLE IF NOT EXISTS performance_detail (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES workspaces(id),
  performance_id UUID NOT NULL REFERENCES employee_performance(id) ON DELETE CASCADE,
  kpi_id UUID NOT NULL REFERENCES kpi_master(id),
  actual_value NUMERIC NOT NULL DEFAULT 0,
  target_value NUMERIC NOT NULL,
  weight NUMERIC NOT NULL,
  score NUMERIC(5,2) NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (performance_id, kpi_id)
);

-- 2. PERFORMANCE AUDIT LOG
CREATE TABLE IF NOT EXISTS performance_audit_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES workspaces(id),
  performance_id UUID NOT NULL REFERENCES employee_performance(id) ON DELETE CASCADE,
  employee_id UUID NOT NULL REFERENCES employees(id),
  updated_by UUID NOT NULL, -- references employees(id) or administrator
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  old_values JSONB NOT NULL,
  new_values JSONB NOT NULL,
  reason TEXT NOT NULL
);

-- 3. CUSTOMER PROPERTY DETAILS
CREATE TABLE IF NOT EXISTS customer_property_details (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES workspaces(id),
  customer_id UUID NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  project_name TEXT,
  builder TEXT,
  property_type TEXT,
  location TEXT,
  area TEXT,
  unit_number TEXT,
  construction_status TEXT,
  property_cost NUMERIC(14,2),
  booking_amount NUMERIC(14,2),
  loan_amount NUMERIC(14,2),
  down_payment NUMERIC(14,2),
  registration_date DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at TIMESTAMPTZ,
  UNIQUE (workspace_id, customer_id, project_name, unit_number)
);

-- 4. CUSTOMER INTERACTIONS
CREATE TABLE IF NOT EXISTS customer_interactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES workspaces(id),
  customer_id UUID NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  employee_id UUID NOT NULL REFERENCES employees(id),
  interaction_date TIMESTAMPTZ NOT NULL DEFAULT now(),
  interaction_notes TEXT NOT NULL,
  loan_information TEXT,
  financial_information TEXT,
  conversation_notes TEXT,
  follow_up_notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at TIMESTAMPTZ
);

-- 5. CUSTOMER AI ANALYSIS
CREATE TABLE IF NOT EXISTS customer_ai_analysis (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES workspaces(id),
  customer_id UUID NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  interaction_id UUID NOT NULL REFERENCES customer_interactions(id) ON DELETE CASCADE,
  customer_sentiment TEXT,
  buying_intent TEXT,
  urgency TEXT,
  objections JSONB DEFAULT '[]'::jsonb,
  pain_points JSONB DEFAULT '[]'::jsonb,
  risk_factors JSONB DEFAULT '[]'::jsonb,
  financial_readiness TEXT,
  competitor_mentions JSONB DEFAULT '[]'::jsonb,
  loan_eligibility_indicators TEXT,
  property_preference TEXT,
  family_requirements TEXT,
  next_best_action TEXT,
  recommended_follow_up TEXT,
  lead_stage TEXT,
  lead_score INTEGER,
  conversion_probability NUMERIC(5,2),
  priority TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at TIMESTAMPTZ
);

-- Setup indexes for fast retrieval
CREATE INDEX IF NOT EXISTS idx_performance_detail_perf_kpi ON performance_detail(performance_id, kpi_id);
CREATE INDEX IF NOT EXISTS idx_performance_audit_log_perf ON performance_audit_log(performance_id);
CREATE INDEX IF NOT EXISTS idx_customer_property_details_cust ON customer_property_details(customer_id);
CREATE INDEX IF NOT EXISTS idx_customer_interactions_cust ON customer_interactions(customer_id);
CREATE INDEX IF NOT EXISTS idx_customer_ai_analysis_interaction ON customer_ai_analysis(interaction_id);
CREATE INDEX IF NOT EXISTS idx_customer_ai_analysis_cust ON customer_ai_analysis(customer_id);

-- Enable RLS
ALTER TABLE performance_detail ENABLE ROW LEVEL SECURITY;
ALTER TABLE performance_audit_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE customer_property_details ENABLE ROW LEVEL SECURITY;
ALTER TABLE customer_interactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE customer_ai_analysis ENABLE ROW LEVEL SECURITY;

-- Setup basic select, insert, update policies
DROP POLICY IF EXISTS performance_detail_select ON performance_detail;
CREATE POLICY performance_detail_select ON performance_detail FOR SELECT USING (workspace_id IN (SELECT current_workspace_ids()));
DROP POLICY IF EXISTS performance_detail_insert ON performance_detail;
CREATE POLICY performance_detail_insert ON performance_detail FOR INSERT WITH CHECK (workspace_id IN (SELECT current_workspace_ids()));
DROP POLICY IF EXISTS performance_detail_update ON performance_detail;
CREATE POLICY performance_detail_update ON performance_detail FOR UPDATE USING (workspace_id IN (SELECT current_workspace_ids()));

DROP POLICY IF EXISTS performance_audit_log_select ON performance_audit_log;
CREATE POLICY performance_audit_log_select ON performance_audit_log FOR SELECT USING (workspace_id IN (SELECT current_workspace_ids()));
DROP POLICY IF EXISTS performance_audit_log_insert ON performance_audit_log;
CREATE POLICY performance_audit_log_insert ON performance_audit_log FOR INSERT WITH CHECK (workspace_id IN (SELECT current_workspace_ids()));

DROP POLICY IF EXISTS customer_property_details_select ON customer_property_details;
CREATE POLICY customer_property_details_select ON customer_property_details FOR SELECT USING (workspace_id IN (SELECT current_workspace_ids()));
DROP POLICY IF EXISTS customer_property_details_insert ON customer_property_details;
CREATE POLICY customer_property_details_insert ON customer_property_details FOR INSERT WITH CHECK (workspace_id IN (SELECT current_workspace_ids()));
DROP POLICY IF EXISTS customer_property_details_update ON customer_property_details;
CREATE POLICY customer_property_details_update ON customer_property_details FOR UPDATE USING (workspace_id IN (SELECT current_workspace_ids()));

DROP POLICY IF EXISTS customer_interactions_select ON customer_interactions;
CREATE POLICY customer_interactions_select ON customer_interactions FOR SELECT USING (workspace_id IN (SELECT current_workspace_ids()));
DROP POLICY IF EXISTS customer_interactions_insert ON customer_interactions;
CREATE POLICY customer_interactions_insert ON customer_interactions FOR INSERT WITH CHECK (workspace_id IN (SELECT current_workspace_ids()));
DROP POLICY IF EXISTS customer_interactions_update ON customer_interactions;
CREATE POLICY customer_interactions_update ON customer_interactions FOR UPDATE USING (workspace_id IN (SELECT current_workspace_ids()));

DROP POLICY IF EXISTS customer_ai_analysis_select ON customer_ai_analysis;
CREATE POLICY customer_ai_analysis_select ON customer_ai_analysis FOR SELECT USING (workspace_id IN (SELECT current_workspace_ids()));
DROP POLICY IF EXISTS customer_ai_analysis_insert ON customer_ai_analysis;
CREATE POLICY customer_ai_analysis_insert ON customer_ai_analysis FOR INSERT WITH CHECK (workspace_id IN (SELECT current_workspace_ids()));
DROP POLICY IF EXISTS customer_ai_analysis_update ON customer_ai_analysis;
CREATE POLICY customer_ai_analysis_update ON customer_ai_analysis FOR UPDATE USING (workspace_id IN (SELECT current_workspace_ids()));
