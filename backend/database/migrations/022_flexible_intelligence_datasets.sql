-- Flexible dataset metadata and preservation of unmapped source columns.
alter table sales_import_rows add column if not exists custom_data jsonb not null default '{}'::jsonb;
alter table sales_imports add column if not exists source_files jsonb not null default '[]'::jsonb;
alter table sales_imports add column if not exists classification jsonb;

create table if not exists sales_dataset_definitions (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id),
  name text not null,
  dataset_type text not null,
  field_schema jsonb not null default '{}'::jsonb,
  created_by uuid references employees(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (workspace_id, name)
);

create index if not exists idx_sales_dataset_definitions_workspace on sales_dataset_definitions(workspace_id, updated_at desc);
alter table sales_dataset_definitions enable row level security;
drop policy if exists sales_dataset_definitions_workspace_select on sales_dataset_definitions;
create policy sales_dataset_definitions_workspace_select on sales_dataset_definitions for select using (workspace_id in (select current_workspace_ids()));

create index if not exists idx_sales_import_rows_custom_data on sales_import_rows using gin (custom_data);

drop policy if exists sales_imports_workspace_all on sales_imports;
create policy sales_imports_workspace_all on sales_imports for all using (workspace_id in (select current_workspace_ids())) with check (workspace_id in (select current_workspace_ids()));
drop policy if exists sales_import_rows_workspace_all on sales_import_rows;
create policy sales_import_rows_workspace_all on sales_import_rows for all using (workspace_id in (select current_workspace_ids())) with check (workspace_id in (select current_workspace_ids()));
drop policy if exists sales_meeting_participants_workspace_all on sales_meeting_participants;
create policy sales_meeting_participants_workspace_all on sales_meeting_participants for all using (meeting_id in (select id from sales_meetings where workspace_id in (select current_workspace_ids()))) with check (meeting_id in (select id from sales_meetings where workspace_id in (select current_workspace_ids())));
