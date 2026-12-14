-- Live loop: ring progress, conversation log, persisted events, simulated supplier inbox.

set search_path = public, extensions;

alter table public.requests
  add column current_ring      smallint not null default 0 check (current_ring between 0 and 3),
  add column search_started_at timestamptz,
  add column fail_reason       text,
  -- Simulation only: scenario clock runs this many times faster than the wall clock.
  add column clock_speed       double precision not null default 1 check (clock_speed between 0.25 and 20),
  add column sim_scenario      text;

alter table public.fulfilments
  add column otp_attempts smallint not null default 0;

-- Every message Purza sent or received, per request. org_id null = the buyer.
create table public.messages (
  id         bigint generated always as identity primary key,
  request_id text not null references public.requests (id) on delete cascade,
  org_id     text references public.orgs (id),
  direction  text not null check (direction in ('out', 'in')),
  channel    contact_channel not null,
  body       text not null,
  created_at timestamptz not null default now()
);
create index messages_request_idx on public.messages (request_id, id);

-- PurzaEvent envelopes, in order. Realtime clients and the SSE endpoint read from here.
create table public.events (
  id         bigint generated always as identity primary key,
  request_id text references public.requests (id) on delete cascade,
  type       text not null,
  payload    jsonb not null,
  ts         timestamptz not null default now()
);
create index events_request_idx on public.events (request_id, id);

-- Replies the simulated suppliers will send, and when.
create table public.sim_inbox (
  id           bigint generated always as identity primary key,
  request_id   text not null references public.requests (id) on delete cascade,
  org_id       text not null references public.orgs (id),
  body         text not null,
  due_at       timestamptz not null,
  delivered_at timestamptz
);
create index sim_inbox_due_idx on public.sim_inbox (due_at) where delivered_at is null;

alter table public.messages enable row level security;
alter table public.events enable row level security;
alter table public.sim_inbox enable row level security;
