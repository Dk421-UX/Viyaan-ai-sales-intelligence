-- Migration: Add AGM Team Master and Hierarchy Management
CREATE TABLE IF NOT EXISTS agm_teams (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES workspaces(id),
  team_name TEXT NOT NULL,
  assigned_agm_user_id UUID REFERENCES employees(id) ON DELETE SET NULL,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by UUID,
  updated_by UUID,
  deleted_at TIMESTAMPTZ,
  UNIQUE (workspace_id, team_name),
  UNIQUE (workspace_id, assigned_agm_user_id)
);

CREATE INDEX IF NOT EXISTS idx_agm_teams_workspace_agm ON agm_teams(workspace_id, assigned_agm_user_id) WHERE deleted_at IS NULL;

ALTER TABLE employees
ADD COLUMN IF NOT EXISTS agm_team_id UUID REFERENCES agm_teams(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_employees_agm_team ON employees(workspace_id, agm_team_id) WHERE deleted_at IS NULL;

-- Enable Row Level Security
ALTER TABLE agm_teams ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS agm_team_workspace_select ON agm_teams;
CREATE POLICY agm_team_workspace_select ON agm_teams 
FOR SELECT USING (workspace_id IN (SELECT current_workspace_ids()));

-- Seed default AGM teams for any existing workspaces
INSERT INTO agm_teams (workspace_id, team_name, status)
SELECT id, 'Suresh Team', 'active'
FROM workspaces
ON CONFLICT (workspace_id, team_name) DO NOTHING;

INSERT INTO agm_teams (workspace_id, team_name, status)
SELECT id, 'Sunil Team', 'active'
FROM workspaces
ON CONFLICT (workspace_id, team_name) DO NOTHING;

INSERT INTO agm_teams (workspace_id, team_name, status)
SELECT id, 'Prasath Team', 'active'
FROM workspaces
ON CONFLICT (workspace_id, team_name) DO NOTHING;
