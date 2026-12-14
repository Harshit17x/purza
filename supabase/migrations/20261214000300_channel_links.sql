-- Which chat belongs to which org, per channel. A chat joins through an invite link signed per org.

set search_path = public, extensions;

create table public.channel_links (
  channel    contact_channel not null,
  -- Telegram chat id (or WhatsApp phone hash later).
  chat_id    text not null,
  org_id     text not null references public.orgs (id) on delete cascade,
  role       text not null check (role in ('buyer', 'supplier')),
  created_at timestamptz not null default now(),
  primary key (channel, chat_id)
);
create index channel_links_org_idx on public.channel_links (org_id, role);

-- Telegram retries webhooks: each update is handled once.
create table public.telegram_updates (
  update_id  bigint primary key,
  created_at timestamptz not null default now()
);

alter table public.channel_links enable row level security;
alter table public.telegram_updates enable row level security;
