-- Project Workspace production fields and analytics helpers.
alter table projects add column if not exists structured_data jsonb not null default '{}'::jsonb;
alter table projects add column if not exists metadata jsonb not null default '{}'::jsonb;

create index if not exists idx_projects_structured_data_gin
  on projects using gin (structured_data);

create index if not exists idx_conversations_metadata_project
  on conversations ((metadata->>'projectId'))
  where deleted_at is null;
