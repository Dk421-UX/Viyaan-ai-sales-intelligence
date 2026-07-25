-- Project Workspace relational model.
alter table customers add column if not exists metadata jsonb not null default '{}'::jsonb;

create table if not exists project_inventory (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id),
  project_id uuid not null references projects(id),
  inventory_type text not null check (inventory_type in ('Plot', 'Apartment', 'Villa', 'Commercial', 'Unit')),
  unique_code text not null,
  plot_number text,
  flat_number text,
  villa_number text,
  tower text,
  block text,
  phase text,
  floor text,
  facing text,
  area text,
  status text not null default 'Available' check (status in ('Available', 'Blocked', 'Booked', 'Sold', 'Reserved')),
  price text,
  offer_price text,
  plc text,
  road_width text,
  corner_plot boolean not null default false,
  special_notes text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (workspace_id, project_id, unique_code)
);

create table if not exists project_documents (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id),
  project_id uuid not null references projects(id),
  document_type text not null,
  filename text not null,
  storage_url text,
  mime_type text,
  size_bytes integer,
  extracted_data jsonb not null default '{}'::jsonb,
  extracted_fields text[] not null default '{}',
  processed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists project_images (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id),
  project_id uuid not null references projects(id),
  image_type text not null default 'Project Image',
  filename text not null,
  storage_url text,
  caption text,
  extracted_data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists project_layouts (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id),
  project_id uuid not null references projects(id),
  layout_type text not null default 'Layout Plan',
  filename text not null,
  storage_url text,
  extracted_objects jsonb not null default '{}'::jsonb,
  searchable_text text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists project_floor_plans (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id),
  project_id uuid not null references projects(id),
  plan_type text not null default 'Floor Plan',
  configuration text,
  tower text,
  floor text,
  area text,
  filename text not null,
  storage_url text,
  extracted_rooms jsonb not null default '{}'::jsonb,
  searchable_text text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists project_customer_links (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id),
  project_id uuid not null references projects(id),
  customer_id uuid not null references customers(id),
  relation_type text not null default 'interested',
  notes text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (workspace_id, project_id, customer_id, relation_type)
);

create table if not exists project_analytics_snapshots (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id),
  project_id uuid not null references projects(id),
  period text not null default 'current',
  metrics jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_project_inventory_project on project_inventory(workspace_id, project_id) where deleted_at is null;
create index if not exists idx_project_documents_project on project_documents(workspace_id, project_id) where deleted_at is null;
create index if not exists idx_project_images_project on project_images(workspace_id, project_id) where deleted_at is null;
create index if not exists idx_project_layouts_project on project_layouts(workspace_id, project_id) where deleted_at is null;
create index if not exists idx_project_floor_plans_project on project_floor_plans(workspace_id, project_id) where deleted_at is null;
create index if not exists idx_project_customer_links_customer on project_customer_links(workspace_id, customer_id) where deleted_at is null;
create index if not exists idx_customers_metadata_gin on customers using gin(metadata);

alter table project_inventory enable row level security;
alter table project_documents enable row level security;
alter table project_images enable row level security;
alter table project_layouts enable row level security;
alter table project_floor_plans enable row level security;
alter table project_customer_links enable row level security;
alter table project_analytics_snapshots enable row level security;

drop policy if exists project_inventory_workspace_select on project_inventory;
create policy project_inventory_workspace_select on project_inventory for select using (workspace_id in (select current_workspace_ids()));

drop policy if exists project_documents_workspace_select on project_documents;
create policy project_documents_workspace_select on project_documents for select using (workspace_id in (select current_workspace_ids()));

drop policy if exists project_images_workspace_select on project_images;
create policy project_images_workspace_select on project_images for select using (workspace_id in (select current_workspace_ids()));

drop policy if exists project_layouts_workspace_select on project_layouts;
create policy project_layouts_workspace_select on project_layouts for select using (workspace_id in (select current_workspace_ids()));

drop policy if exists project_floor_plans_workspace_select on project_floor_plans;
create policy project_floor_plans_workspace_select on project_floor_plans for select using (workspace_id in (select current_workspace_ids()));

drop policy if exists project_customer_links_workspace_select on project_customer_links;
create policy project_customer_links_workspace_select on project_customer_links for select using (workspace_id in (select current_workspace_ids()));

drop policy if exists project_analytics_snapshots_workspace_select on project_analytics_snapshots;
create policy project_analytics_snapshots_workspace_select on project_analytics_snapshots for select using (workspace_id in (select current_workspace_ids()));
