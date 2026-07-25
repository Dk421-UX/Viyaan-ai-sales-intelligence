-- Add structured_data and metadata to projects table
alter table projects add column if not exists structured_data jsonb not null default '{}'::jsonb;
alter table projects add column if not exists metadata jsonb not null default '{}'::jsonb;
