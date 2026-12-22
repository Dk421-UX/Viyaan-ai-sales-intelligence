create table if not exists sales_import_templates (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id),
  name text not null,
  mapping jsonb not null default '{}'::jsonb,
  created_by uuid references employees(id),
  created_at timestamptz not null default now(),
  unique (workspace_id, name)
);

create index if not exists idx_sales_import_templates_workspace on sales_import_templates(workspace_id, created_at desc);
alter table sales_import_templates enable row level security;
drop policy if exists sales_import_templates_workspace_select on sales_import_templates;
create policy sales_import_templates_workspace_select on sales_import_templates for select using (workspace_id in (select current_workspace_ids()));

alter table sales_import_rows add column if not exists quality_status text not null default 'valid' check (quality_status in ('valid','warning','invalid','duplicate','requires_review'));
alter table sales_import_rows add column if not exists validation_issues jsonb not null default '[]'::jsonb;
alter table sales_imports add column if not exists dataset_type text not null default 'sales_report';
alter table sales_imports add column if not exists reporting_period_start date;
alter table sales_imports add column if not exists reporting_period_end date;
create index if not exists idx_sales_import_rows_workspace_import on sales_import_rows(workspace_id, import_id, source_row);
create index if not exists idx_sales_import_rows_workspace_quality on sales_import_rows(workspace_id, quality_status, created_at desc);
