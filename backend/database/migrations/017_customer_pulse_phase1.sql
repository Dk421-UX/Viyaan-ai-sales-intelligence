CREATE TABLE IF NOT EXISTS customer_pulse_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES workspaces(id),
  customer_id UUID NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  employee_id UUID NOT NULL REFERENCES employees(id),
  site_visit_id UUID NOT NULL REFERENCES customer_site_visits(id) ON DELETE CASCADE,
  secure_token TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'submitted', 'expired', 'cancelled')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  submitted_at TIMESTAMPTZ,
  qr_generated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS customer_pulse_answers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID NOT NULL REFERENCES customer_pulse_sessions(id) ON DELETE CASCADE,
  question_key TEXT NOT NULL,
  question_type TEXT NOT NULL CHECK (question_type IN ('rating', 'text', 'single_choice', 'multi_choice', 'boolean')),
  answer JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS customer_pulse_summary (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID NOT NULL UNIQUE REFERENCES customer_pulse_sessions(id) ON DELETE CASCADE,
  workspace_id UUID NOT NULL REFERENCES workspaces(id),
  customer_id UUID NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  site_visit_id UUID NOT NULL REFERENCES customer_site_visits(id) ON DELETE CASCADE,
  summary_data JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_customer_pulse_sessions_visit_active
  ON customer_pulse_sessions(site_visit_id)
  WHERE status = 'active';

CREATE INDEX IF NOT EXISTS idx_customer_pulse_sessions_workspace_customer
  ON customer_pulse_sessions(workspace_id, customer_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_customer_pulse_sessions_token
  ON customer_pulse_sessions(secure_token);

CREATE INDEX IF NOT EXISTS idx_customer_pulse_answers_session
  ON customer_pulse_answers(session_id);

ALTER TABLE customer_pulse_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE customer_pulse_answers ENABLE ROW LEVEL SECURITY;
ALTER TABLE customer_pulse_summary ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS customer_pulse_sessions_select ON customer_pulse_sessions;
CREATE POLICY customer_pulse_sessions_select ON customer_pulse_sessions
  FOR SELECT USING (workspace_id IN (SELECT current_workspace_ids()));

DROP POLICY IF EXISTS customer_pulse_sessions_insert ON customer_pulse_sessions;
CREATE POLICY customer_pulse_sessions_insert ON customer_pulse_sessions
  FOR INSERT WITH CHECK (workspace_id IN (SELECT current_workspace_ids()));

DROP POLICY IF EXISTS customer_pulse_sessions_update ON customer_pulse_sessions;
CREATE POLICY customer_pulse_sessions_update ON customer_pulse_sessions
  FOR UPDATE USING (workspace_id IN (SELECT current_workspace_ids()));

DROP POLICY IF EXISTS customer_pulse_answers_select ON customer_pulse_answers;
CREATE POLICY customer_pulse_answers_select ON customer_pulse_answers
  FOR SELECT USING (
    session_id IN (
      SELECT id FROM customer_pulse_sessions
      WHERE workspace_id IN (SELECT current_workspace_ids())
    )
  );

DROP POLICY IF EXISTS customer_pulse_answers_insert ON customer_pulse_answers;
CREATE POLICY customer_pulse_answers_insert ON customer_pulse_answers
  FOR INSERT WITH CHECK (
    session_id IN (
      SELECT id FROM customer_pulse_sessions
      WHERE workspace_id IN (SELECT current_workspace_ids())
    )
  );

DROP POLICY IF EXISTS customer_pulse_summary_select ON customer_pulse_summary;
CREATE POLICY customer_pulse_summary_select ON customer_pulse_summary
  FOR SELECT USING (workspace_id IN (SELECT current_workspace_ids()));

DROP POLICY IF EXISTS customer_pulse_summary_insert ON customer_pulse_summary;
CREATE POLICY customer_pulse_summary_insert ON customer_pulse_summary
  FOR INSERT WITH CHECK (workspace_id IN (SELECT current_workspace_ids()));
