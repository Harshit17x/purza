-- Model answers keyed by sha256(prompt version, model, input). Server-only: RLS on, no policies.
-- Lets demos replay parsed messages with LLM_CACHE_ONLY=1 (no network, no spend).

create table public.llm_cache (
  key        text primary key check (key ~ '^[0-9a-f]{64}$'),
  kind       text not null check (kind in ('text', 'photo')),
  model      text not null,
  value      jsonb not null,
  created_at timestamptz not null default now()
);
alter table public.llm_cache enable row level security;
