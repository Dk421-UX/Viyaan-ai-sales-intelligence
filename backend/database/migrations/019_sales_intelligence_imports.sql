create table if not exists sales_imports (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id),
  uploaded_by uuid references employees(id),
  filename text not null,
  source_hash text not null,
  mapping jsonb not null default '{}'::jsonb,
  status text not null default 'processing' check (status in ('processing','completed','failed')),
  total_rows integer not null default 0,
  imported_rows integer not null default 0,
  skipped_rows integer not null default 0,
  error_count integer not null default 0,
  created_at timestamptz not null default now(),
  completed_at timestamptz,
  unique (workspace_id, source_hash)
);

create table if not exists sales_import_rows (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id),
  import_id uuid not null references sales_imports(id) on delete cascade,
  source_row integer not null,
  record_hash text not null,
  raw_data jsonb not null,
  mapped_data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  unique (import_id, record_hash)
);

create index if not exists idx_sales_imports_workspace_created on sales_imports(workspace_id, created_at desc);
create index if not exists idx_sales_import_rows_workspace on sales_import_rows(workspace_id, created_at desc);
alter table sales_imports enable row level security;
alter table sales_import_rows enable row level security;
