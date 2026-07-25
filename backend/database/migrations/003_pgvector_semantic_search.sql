-- Enable vector extension
create extension if not exists vector;

-- Add embedding vector column to knowledge_objects
alter table knowledge_objects
  add column if not exists embedding vector(768);

-- Create HNSW index for cosine distance similarity search
create index if not exists idx_knowledge_objects_embedding_hnsw
  on knowledge_objects
  using hnsw (embedding vector_cosine_ops);

-- Create postgres function (RPC) for similarity matching
create or replace function match_knowledge_objects(
  query_embedding vector(768),
  match_threshold float,
  match_count int,
  filter_workspace_id uuid,
  filter_category text default null
)
returns table (
  id uuid,
  category text,
  title text,
  summary text,
  content text,
  source_url text,
  similarity float
)
language plpgsql
stable
as $$
begin
  return query
  select
    ko.id,
    ko.category,
    ko.title,
    ko.summary,
    ko.content,
    ko.source_url,
    1 - (ko.embedding <=> query_embedding) as similarity
  from knowledge_objects ko
  where ko.workspace_id = filter_workspace_id
    and ko.deleted_at is null
    and (filter_category is null or ko.category = filter_category)
    and 1 - (ko.embedding <=> query_embedding) > match_threshold
  order by ko.embedding <=> query_embedding
  limit match_count;
end;
$$;
