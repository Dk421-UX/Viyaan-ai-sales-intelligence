create extension if not exists "pgcrypto";

create table if not exists workspaces (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  status text not null default 'active' check (status in ('active', 'suspended')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists roles (
  code text primary key,
  name text not null,
  permissions text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

insert into roles (code, name, permissions) values
  ('owner', 'Owner', array['*']),
  ('admin', 'Admin', array['workspaces:read','employees:read','employees:write','customers:read','customers:write','projects:read','projects:write','conversations:read','conversations:write','knowledge:read','knowledge:write','tasks:read','tasks:write','ai:use']),
  ('manager', 'Manager', array['employees:read','customers:read','customers:write','projects:read','conversations:read','conversations:write','knowledge:read','tasks:read','tasks:write','ai:use']),
  ('employee', 'Employee', array['customers:read','customers:write','projects:read','conversations:write','knowledge:read','tasks:read','tasks:write','ai:use']),
  ('viewer', 'Viewer', array['customers:read','projects:read','conversations:read','knowledge:read','tasks:read']),
  ('developer', 'Developer', array['workspaces:read','employees:read','customers:read','projects:read','conversations:read','knowledge:read','tasks:read','ai:use'])
on conflict (code) do update set name = excluded.name, permissions = excluded.permissions, updated_at = now();

create table if not exists employees (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id),
  user_id uuid,
  full_name text not null,
  email text not null,
  phone text,
  status text not null default 'active' check (status in ('active', 'invited', 'disabled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (workspace_id, email)
);

create table if not exists employee_workspace_roles (
  workspace_id uuid not null references workspaces(id),
  employee_id uuid not null references employees(id),
  user_id uuid not null,
  role_code text not null references roles(code),
  permissions text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (workspace_id, employee_id, role_code)
);

create table if not exists projects (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id),
  name text not null,
  location text,
  status text not null default 'active',
  description text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists customers (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id),
  assigned_employee_id uuid references employees(id),
  display_name text not null,
  phone text,
  email text,
  source text,
  buying_stage text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists conversations (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id),
  customer_id uuid references customers(id),
  employee_id uuid not null references employees(id),
  channel text not null default 'voice',
  occurred_at timestamptz not null default now(),
  transcript text not null,
  language text,
  summary text,
  analysis jsonb not null default '{}'::jsonb,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists customer_memory (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id),
  customer_id uuid not null references customers(id),
  conversation_id uuid references conversations(id),
  memory_type text not null,
  value jsonb not null,
  confidence numeric(4,3) not null check (confidence >= 0 and confidence <= 1),
  source text not null,
  superseded_by uuid references customer_memory(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists knowledge_documents (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id),
  project_id uuid references projects(id),
  title text not null,
  source_type text not null,
  content text not null,
  tags text[] not null default '{}',
  status text not null default 'draft' check (status in ('draft', 'published', 'archived')),
  version integer not null default 1,
  search_vector tsvector generated always as (to_tsvector('english', coalesce(title, '') || ' ' || coalesce(content, ''))) stored,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists knowledge_chunks (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id),
  document_id uuid not null references knowledge_documents(id),
  chunk_index integer not null,
  content text not null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (document_id, chunk_index)
);

create table if not exists tasks (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id),
  customer_id uuid references customers(id),
  assigned_employee_id uuid references employees(id),
  title text not null,
  description text,
  status text not null default 'open' check (status in ('open', 'in_progress', 'done', 'cancelled')),
  priority text not null default 'normal',
  due_at timestamptz,
  source text not null default 'ai',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists notifications (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id),
  employee_id uuid references employees(id),
  type text not null,
  payload jsonb not null default '{}'::jsonb,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists audit_logs (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid references workspaces(id),
  actor_user_id uuid,
  action text not null,
  entity_type text not null,
  entity_id uuid,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists ai_logs (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id),
  provider text not null,
  prompt_name text not null,
  prompt_version text not null,
  latency_ms integer not null,
  status text not null check (status in ('success', 'failure')),
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_employees_workspace on employees(workspace_id) where deleted_at is null;
create index if not exists idx_customers_workspace on customers(workspace_id) where deleted_at is null;
create index if not exists idx_projects_workspace on projects(workspace_id) where deleted_at is null;
create index if not exists idx_conversations_workspace_customer on conversations(workspace_id, customer_id) where deleted_at is null;
create index if not exists idx_customer_memory_customer_type on customer_memory(workspace_id, customer_id, memory_type) where deleted_at is null;
create index if not exists idx_knowledge_documents_search on knowledge_documents using gin(search_vector);
create index if not exists idx_tasks_workspace_due on tasks(workspace_id, due_at) where deleted_at is null;
create index if not exists idx_ai_logs_workspace_created on ai_logs(workspace_id, created_at);

create or replace function current_workspace_ids()
returns setof uuid
language sql
stable
as $$
  select workspace_id
  from employee_workspace_roles
  where user_id = auth.uid()
$$;

alter table workspaces enable row level security;
alter table employees enable row level security;
alter table employee_workspace_roles enable row level security;
alter table projects enable row level security;
alter table customers enable row level security;
alter table conversations enable row level security;
alter table customer_memory enable row level security;
alter table knowledge_documents enable row level security;
alter table knowledge_chunks enable row level security;
alter table tasks enable row level security;
alter table notifications enable row level security;
alter table audit_logs enable row level security;
alter table ai_logs enable row level security;

drop policy if exists workspace_member_select on workspaces;
create policy workspace_member_select on workspaces for select using (id in (select current_workspace_ids()));

drop policy if exists employee_workspace_select on employees;
create policy employee_workspace_select on employees for select using (workspace_id in (select current_workspace_ids()));

drop policy if exists employee_role_select on employee_workspace_roles;
create policy employee_role_select on employee_workspace_roles for select using (workspace_id in (select current_workspace_ids()));

drop policy if exists project_workspace_select on projects;
create policy project_workspace_select on projects for select using (workspace_id in (select current_workspace_ids()));

drop policy if exists customer_workspace_select on customers;
create policy customer_workspace_select on customers for select using (workspace_id in (select current_workspace_ids()));

drop policy if exists conversation_workspace_select on conversations;
create policy conversation_workspace_select on conversations for select using (workspace_id in (select current_workspace_ids()));

drop policy if exists customer_memory_workspace_select on customer_memory;
create policy customer_memory_workspace_select on customer_memory for select using (workspace_id in (select current_workspace_ids()));

drop policy if exists knowledge_document_workspace_select on knowledge_documents;
create policy knowledge_document_workspace_select on knowledge_documents for select using (workspace_id in (select current_workspace_ids()));

drop policy if exists knowledge_chunk_workspace_select on knowledge_chunks;
create policy knowledge_chunk_workspace_select on knowledge_chunks for select using (workspace_id in (select current_workspace_ids()));

drop policy if exists task_workspace_select on tasks;
create policy task_workspace_select on tasks for select using (workspace_id in (select current_workspace_ids()));

drop policy if exists notification_workspace_select on notifications;
create policy notification_workspace_select on notifications for select using (workspace_id in (select current_workspace_ids()));

drop policy if exists audit_log_workspace_select on audit_logs;
create policy audit_log_workspace_select on audit_logs for select using (workspace_id in (select current_workspace_ids()));

drop policy if exists ai_log_workspace_select on ai_logs;
create policy ai_log_workspace_select on ai_logs for select using (workspace_id in (select current_workspace_ids()));
