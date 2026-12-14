-- Stock imports: a preview the supplier checks before anything is published.

set search_path = public, extensions;

create table public.ingests (
  id             text primary key,
  org_id         text not null references public.orgs (id) on delete cascade,
  kind           text not null check (kind in ('photo', 'csv', 'text')),
  source         stock_source not null,
  column_mapping jsonb,
  rows           jsonb not null,                      -- IngestRow[]
  created_at     timestamptz not null default now(),
  committed_at   timestamptz
);
create index ingests_org_idx on public.ingests (org_id, created_at desc);

alter table public.ingests enable row level security;
