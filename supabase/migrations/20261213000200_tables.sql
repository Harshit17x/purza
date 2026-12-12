-- Core tables. Money = integer paise, distance = metres, time = timestamptz (UTC).
-- Phone numbers are stored only as phone_hash = sha256(salt + E164).

set search_path = public, extensions;

-- ── Geography ───────────────────────────────────────────────────────────────

create table public.clusters (
  id         text primary key check (id ~ '^[a-z0-9_]+$'),
  name       text not null,
  centroid   geography(point, 4326) not null,
  -- Rough outline for the map; not a legal boundary.
  polygon    geography(polygon, 4326) not null,
  created_at timestamptz not null default now()
);

create table public.orgs (
  id              text primary key default gen_random_uuid()::text,
  type            org_type not null,
  name            text not null,
  address_label   text not null,
  area_label      text not null,
  cluster_id      text references public.clusters (id),
  -- Exact location: never exposed to anon. geo_approx is what masked views show (~300 m off for real orgs).
  geo             geography(point, 4326) not null,
  geo_approx      geography(point, 4326) not null,
  gstin           text,
  gstin_valid     boolean not null default false,
  phone_hash      text unique,
  contact_via     contact_channel not null default 'whatsapp',
  whatsapp_opt_in boolean not null default false,
  languages       text[] not null default '{}',
  families        part_family[] not null default '{}',
  verified_level  smallint not null default 0 check (verified_level between 0 and 3),
  trust_score     double precision not null default 0.5 check (trust_score between 0 and 1),
  fills           integer not null default 0 check (fills >= 0),
  -- true unless a human confirmed the org is real.
  is_demo         boolean not null default true,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
create index orgs_geo_gix on public.orgs using gist (geo);
create index orgs_cluster_idx on public.orgs (cluster_id);
create index orgs_name_trgm on public.orgs using gin (name gin_trgm_ops);

create table public.users (
  id         text primary key default gen_random_uuid()::text,
  org_id     text not null references public.orgs (id) on delete cascade,
  phone_hash text not null unique,
  role       text not null check (role in ('maintenance', 'stores', 'owner', 'supplier_staff')),
  languages  text[] not null default '{}',
  channel    contact_channel not null default 'whatsapp',
  created_at timestamptz not null default now()
);

-- ── Parts catalogue ─────────────────────────────────────────────────────────

create table public.parts (
  id          text primary key,
  family      part_family not null,
  designation text not null,
  label       text not null,
  -- mm unless the key says otherwise, e.g. {"bore":25,"od":52,"width":15}
  dims        jsonb not null default '{}',
  attrs       jsonb not null default '{}',
  created_at  timestamptz not null default now(),
  unique (family, designation)
);
create index parts_dims_gin on public.parts using gin (dims jsonb_path_ops);

create table public.part_aliases (
  id         bigint generated always as identity primary key,
  part_id    text not null references public.parts (id) on delete cascade,
  alias      text not null,
  -- Keep in sync with normAlias() in packages/core.
  alias_norm text generated always as (upper(regexp_replace(alias, '[^A-Za-z0-9]', '', 'g'))) stored,
  brand      text,
  source     text not null default 'seed' check (source in ('seed', 'learned', 'manual')),
  created_at timestamptz not null default now(),
  -- One meaning per key: an alias never points at two parts.
  unique (alias_norm)
);
create index part_aliases_part_idx on public.part_aliases (part_id);
create index part_aliases_trgm on public.part_aliases using gin (alias_norm gin_trgm_ops);

-- Directed: "equiv_part_id can stand in for part_id at this tier". Brand-level interchangeability
-- (same designation, other maker) is decided at offer time, not stored here.
create table public.part_xref (
  part_id       text not null references public.parts (id) on delete cascade,
  equiv_part_id text not null references public.parts (id) on delete cascade,
  tier          equiv_tier not null,
  note          text not null default '',
  primary key (part_id, equiv_part_id),
  check (part_id <> equiv_part_id)
);

-- ── Machines (fleet graph: same model → likely stocks its wear parts) ──────

create table public.machine_models (
  id    text primary key,
  make  text not null,
  model text not null,
  kind  text not null,
  unique (make, model)
);

create table public.machine_model_parts (
  model_id        text not null references public.machine_models (id) on delete cascade,
  part_id         text not null references public.parts (id),
  qty_per_machine integer not null default 1 check (qty_per_machine > 0),
  primary key (model_id, part_id)
);

create table public.machines (
  id         text primary key default gen_random_uuid()::text,
  org_id     text not null references public.orgs (id) on delete cascade,
  model_id   text not null references public.machine_models (id),
  count      integer not null default 1 check (count > 0),
  created_at timestamptz not null default now(),
  unique (org_id, model_id)
);

-- ── Inventory ───────────────────────────────────────────────────────────────

create table public.inventory (
  id               text primary key default gen_random_uuid()::text,
  org_id           text not null references public.orgs (id) on delete cascade,
  part_id          text references public.parts (id),
  raw_text         text not null,
  qty              integer check (qty >= 0),
  unit             stock_unit not null default 'pcs',
  source           stock_source not null,
  confidence       double precision not null check (confidence between 0 and 1),
  -- When the stock was last confirmed (drives freshness decay).
  confirmed_at     timestamptz not null default now(),
  reviewed_at      timestamptz,
  published        boolean not null default false,
  media_path       text,
  media_expires_at timestamptz,
  created_at       timestamptz not null default now(),
  -- Low-confidence rows are never published without a human review.
  constraint inventory_publish_needs_confidence
    check (not published or confidence >= 0.8 or reviewed_at is not null)
);
create index inventory_part_idx on public.inventory (part_id) where published;
create index inventory_org_idx on public.inventory (org_id);

-- ── Requests → candidates → offers → fulfilment ────────────────────────────

create table public.requests (
  id                         text primary key default gen_random_uuid()::text,
  buyer_org_id               text not null references public.orgs (id),
  raw                        jsonb not null,               -- RawInput
  parsed                     jsonb,                        -- ParsedPart, null while parsing
  family                     text generated always as (parsed ->> 'family') stored,
  canonical_part_id          text references public.parts (id),
  urgency                    urgency not null default 'today',
  downtime_cost_per_hr_paise bigint check (downtime_cost_per_hr_paise >= 0),
  cluster_id                 text not null references public.clusters (id),
  geo                        geography(point, 4326) not null,
  confidence                 double precision not null default 0 check (confidence between 0 and 1),
  missing_questions          jsonb not null default '[]',  -- MissingQuestion[] (at most one)
  status                     request_status not null default 'parsing',
  is_demo                    boolean not null default false,
  created_at                 timestamptz not null default now(),
  updated_at                 timestamptz not null default now(),
  check (status = 'parsing' or parsed is not null),
  check (jsonb_typeof(missing_questions) = 'array' and jsonb_array_length(missing_questions) <= 1)
);
create index requests_created_idx on public.requests (created_at desc);
create index requests_status_idx on public.requests (status);

create table public.request_candidates (
  request_id text not null references public.requests (id) on delete cascade,
  org_id     text not null references public.orgs (id),
  p_has      double precision not null check (p_has between 0 and 1),
  reasons    jsonb not null default '[]',                  -- Reason[]
  ring       smallint not null check (ring between 1 and 3),
  distance_m integer not null check (distance_m >= 0),
  pinged_at  timestamptz,
  replied_at timestamptz,
  reply      candidate_reply,
  primary key (request_id, org_id)
);

create table public.offers (
  id               text primary key default gen_random_uuid()::text,
  request_id       text not null references public.requests (id) on delete cascade,
  org_id           text not null references public.orgs (id),
  part_id          text references public.parts (id),
  part_tier        equiv_tier not null,
  part_label       text not null,
  qty              integer not null check (qty > 0),
  price_paise      bigint check (price_paise >= 0),
  condition        part_condition not null,
  eta_min          integer not null check (eta_min >= 0),
  proof_photo_path text,
  score            double precision not null check (score between 0 and 1),
  status           offer_status not null default 'open',
  accepted_at      timestamptz,
  created_at       timestamptz not null default now(),
  foreign key (request_id, org_id) references public.request_candidates (request_id, org_id)
);
-- At most one accepted offer per request.
create unique index offers_one_accepted on public.offers (request_id) where status = 'accepted';
create index offers_request_idx on public.offers (request_id);

create table public.fulfilments (
  offer_id     text primary key references public.offers (id) on delete cascade,
  request_id   text not null references public.requests (id) on delete cascade,
  mode         fulfilment_mode not null,
  eta_min      integer not null check (eta_min >= 0),
  -- 6-digit OTP, stored only as a hash.
  otp_hash     text not null,
  status       fulfilment_status not null default 'assigned',
  track        jsonb not null default '[]',                -- TrackPoint[]
  delivered_at timestamptz,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

-- ── Trust & KPIs ────────────────────────────────────────────────────────────

create table public.trust_events (
  id         bigint generated always as identity primary key,
  org_id     text not null references public.orgs (id) on delete cascade,
  kind       text not null check (kind in ('fill', 'no_show', 'report', 'gst_verified', 'late')),
  request_id text references public.requests (id) on delete set null,
  weight     double precision not null default 1,
  note       text,
  created_at timestamptz not null default now()
);

create table public.kpi_events (
  id         bigint generated always as identity primary key,
  request_id text not null references public.requests (id) on delete cascade,
  kind       text not null check (kind in ('created', 'parsed', 'first_ping', 'first_reply', 'first_confirm', 'accepted', 'delivered')),
  ts         timestamptz not null default now(),
  basis      text not null default 'measured' check (basis in ('measured', 'simulated')),
  unique (request_id, kind)
);
