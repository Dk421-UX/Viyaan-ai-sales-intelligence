create table if not exists sales_meetings (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id),
  title text not null,
  meeting_type text not null default 'sales_review',
  scheduled_at timestamptz not null,
  objectives text[] not null default '{}',
  agenda text not null default '',
  notes text not null default '',
  decisions text[] not null default '{}',
  summary text,
  status text not null default 'scheduled' check (status in ('scheduled','completed','cancelled')),
  created_by uuid references employees(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists sales_meeting_participants (
  meeting_id uuid not null references sales_meetings(id) on delete cascade,
  employee_id uuid not null references employees(id),
  primary key (meeting_id, employee_id)
);

create table if not exists sales_meeting_actions (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id),
  meeting_id uuid references sales_meetings(id) on delete set null,
  title text not null,
  description text not null default '',
  assigned_employee_id uuid references employees(id),
  related_project_id uuid references projects(id),
  priority text not null default 'normal',
  due_at timestamptz,
  status text not null default 'pending' check (status in ('pending','in_progress','completed','overdue','cancelled')),
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_sales_meetings_workspace_date on sales_meetings(workspace_id, scheduled_at desc);
create index if not exists idx_sales_meeting_actions_workspace_status on sales_meeting_actions(workspace_id, status, due_at);
alter table sales_meetings enable row level security;
alter table sales_meeting_participants enable row level security;
alter table sales_meeting_actions enable row level security;

drop policy if exists sales_meetings_workspace_select on sales_meetings;
create policy sales_meetings_workspace_select on sales_meetings for select using (workspace_id in (select current_workspace_ids()));
drop policy if exists sales_meeting_actions_workspace_select on sales_meeting_actions;
create policy sales_meeting_actions_workspace_select on sales_meeting_actions for select using (workspace_id in (select current_workspace_ids()));
