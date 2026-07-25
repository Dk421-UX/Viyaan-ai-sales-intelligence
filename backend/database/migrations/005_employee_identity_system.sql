-- Migration: New Employee Identity System columns
ALTER TABLE employees 
ADD COLUMN IF NOT EXISTS employee_code TEXT,
ADD COLUMN IF NOT EXISTS designation TEXT,
ADD COLUMN IF NOT EXISTS department TEXT,
ADD COLUMN IF NOT EXISTS branch TEXT,
ADD COLUMN IF NOT EXISTS last_login TIMESTAMPTZ;

-- Ensure employee_code is unique across workspace
ALTER TABLE employees
ADD CONSTRAINT unique_employee_code UNIQUE (workspace_id, employee_code);
