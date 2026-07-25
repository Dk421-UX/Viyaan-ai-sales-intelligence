-- Create administrators table
CREATE TABLE IF NOT EXISTS administrators (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  username TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'admin',
  failed_login_attempts INTEGER NOT NULL DEFAULT 0,
  lockout_until TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Seed default admin account: user 'admin', password 'viyaan-admin-2026'
INSERT INTO administrators (username, password_hash, role)
VALUES ('admin', '$2b$10$hDJsZeBgDfdHm2JmjOzXXuuQQwaTK0KdT3kZ9qCbJUFFyKlMAw9eO', 'admin')
ON CONFLICT (username) DO NOTHING;

-- Create admin_audit_logs table
CREATE TABLE IF NOT EXISTS admin_audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_id UUID REFERENCES administrators(id),
  action TEXT NOT NULL,
  affected_resource TEXT,
  status TEXT NOT NULL,
  ip_address TEXT,
  browser TEXT,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
