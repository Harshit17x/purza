-- Delivery jobs are the original messages. Historical messages remain outside the queue.
alter table public.messages
  add column buttons jsonb,
  add column retry_at timestamptz,
  add column attempts integer not null default 0,
  add column sent_at timestamptz;
create index messages_pending on public.messages(retry_at, id) where retry_at is not null;
alter table public.requests add column buyer_chat_id text;

-- Fictional workshop sessions never participate in pilot analytics or Telegram outreach.
create table public.demo_workspaces (
  id uuid primary key,
  revision integer not null default 0,
  snapshot jsonb not null,
  updated_at timestamptz not null default now()
);
alter table public.demo_workspaces enable row level security;
create index demo_workspaces_age on public.demo_workspaces(updated_at);

