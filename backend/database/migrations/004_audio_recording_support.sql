-- Migration 004: Add audio recording support to conversations and list endpoint
-- Adds audio_url column and conversation list query support

alter table conversations
  add column if not exists audio_url text,
  add column if not exists duration_seconds integer;

create index if not exists idx_conversations_workspace_employee
  on conversations(workspace_id, employee_id, occurred_at desc)
  where deleted_at is null;
