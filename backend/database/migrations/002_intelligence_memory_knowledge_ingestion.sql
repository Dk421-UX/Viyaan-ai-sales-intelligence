create table if not exists knowledge_objects (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id),
  category text not null,
  title text not null,
  summary text not null,
  content text not null,
  keywords text[] not null default '{}',
  tags text[] not null default '{}',
  entities jsonb not null default '{}'::jsonb,
  source_url text not null,
  language text not null default 'unknown',
  version integer not null default 1,
  confidence numeric(4,3) not null check (confidence >= 0 and confidence <= 1),
  last_updated timestamptz not null,
  relationships jsonb not null default '[]'::jsonb,
  search_tokens text[] not null default '{}',
  search_vector tsvector generated always as (
    to_tsvector('english', coalesce(title, '') || ' ' || coalesce(summary, '') || ' ' || coalesce(content, ''))
  ) stored,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (workspace_id, source_url, title, version)
);

alter table customer_memory
  add column if not exists search_vector tsvector generated always as (
    to_tsvector('english', coalesce(memory_type, '') || ' ' || coalesce(value::text, '') || ' ' || coalesce(source, ''))
  ) stored;

create index if not exists idx_customer_memory_search on customer_memory using gin(search_vector);
create index if not exists idx_knowledge_objects_workspace_category on knowledge_objects(workspace_id, category) where deleted_at is null;
create index if not exists idx_knowledge_objects_search on knowledge_objects using gin(search_vector);

create or replace function set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_workspaces_updated_at on workspaces;
create trigger trg_workspaces_updated_at before update on workspaces for each row execute function set_updated_at();

drop trigger if exists trg_employees_updated_at on employees;
create trigger trg_employees_updated_at before update on employees for each row execute function set_updated_at();

drop trigger if exists trg_customers_updated_at on customers;
create trigger trg_customers_updated_at before update on customers for each row execute function set_updated_at();

drop trigger if exists trg_projects_updated_at on projects;
create trigger trg_projects_updated_at before update on projects for each row execute function set_updated_at();

drop trigger if exists trg_conversations_updated_at on conversations;
create trigger trg_conversations_updated_at before update on conversations for each row execute function set_updated_at();

drop trigger if exists trg_customer_memory_updated_at on customer_memory;
create trigger trg_customer_memory_updated_at before update on customer_memory for each row execute function set_updated_at();

drop trigger if exists trg_knowledge_documents_updated_at on knowledge_documents;
create trigger trg_knowledge_documents_updated_at before update on knowledge_documents for each row execute function set_updated_at();

drop trigger if exists trg_knowledge_objects_updated_at on knowledge_objects;
create trigger trg_knowledge_objects_updated_at before update on knowledge_objects for each row execute function set_updated_at();

alter table knowledge_objects enable row level security;

drop policy if exists knowledge_objects_workspace_select on knowledge_objects;
create policy knowledge_objects_workspace_select on knowledge_objects
  for select using (workspace_id in (select current_workspace_ids()));

drop policy if exists knowledge_objects_workspace_insert on knowledge_objects;
create policy knowledge_objects_workspace_insert on knowledge_objects
  for insert with check (workspace_id in (select current_workspace_ids()));

drop policy if exists knowledge_objects_workspace_update on knowledge_objects;
create policy knowledge_objects_workspace_update on knowledge_objects
  for update using (workspace_id in (select current_workspace_ids()))
  with check (workspace_id in (select current_workspace_ids()));

drop policy if exists knowledge_objects_workspace_delete on knowledge_objects;
create policy knowledge_objects_workspace_delete on knowledge_objects
  for delete using (workspace_id in (select current_workspace_ids()));

drop policy if exists customers_workspace_insert on customers;
create policy customers_workspace_insert on customers
  for insert with check (workspace_id in (select current_workspace_ids()));

drop policy if exists conversations_workspace_insert on conversations;
create policy conversations_workspace_insert on conversations
  for insert with check (workspace_id in (select current_workspace_ids()));

drop policy if exists customer_memory_workspace_insert on customer_memory;
create policy customer_memory_workspace_insert on customer_memory
  for insert with check (workspace_id in (select current_workspace_ids()));

drop policy if exists tasks_workspace_insert on tasks;
create policy tasks_workspace_insert on tasks
  for insert with check (workspace_id in (select current_workspace_ids()));

drop policy if exists knowledge_documents_workspace_insert on knowledge_documents;
create policy knowledge_documents_workspace_insert on knowledge_documents
  for insert with check (workspace_id in (select current_workspace_ids()));
