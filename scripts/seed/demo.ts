import { createHash } from "node:crypto";
import { REQUEST_STATES } from "../../apps/web/mocks/fixtures";
import type { Tx } from "./db";

/** Demo machines, inventory and requests. Every row belongs to an is_demo org; requests have is_demo = true. */

const MODELS = [
  {
    id: "mm_demo_lathe_l200",
    make: "Demo",
    model: "CNC lathe L-200",
    kind: "cnc_lathe",
    parts: [
      ["part_6205_2rs", 2],
      ["part_6206_2rs", 1],
      ["part_vbelt_a38", 3],
    ],
  },
  {
    id: "mm_demo_conveyor_c10",
    make: "Demo",
    model: "Conveyor drive C-10",
    kind: "conveyor",
    parts: [
      ["part_6205_2rs", 4],
      ["part_vbelt_b52", 2],
      ["part_seal_35x52x7", 2],
    ],
  },
] as const;

const MACHINES = [
  ["org_demo_01", "mm_demo_lathe_l200", 2],
  ["org_demo_03", "mm_demo_lathe_l200", 4],
  ["org_demo_06", "mm_demo_lathe_l200", 1],
  ["org_demo_19", "mm_demo_conveyor_c10", 2],
] as const;

/** [id, org, part, raw text, qty, source, confidence, days since confirmed, published] */
const INVENTORY = [
  [
    "inv_demo_01",
    "org_demo_02",
    "part_6205_2rs",
    "6205-2RS1 SKF",
    6,
    "confirmed_reply",
    0.95,
    3,
    true,
  ],
  [
    "inv_demo_02",
    "org_demo_04",
    "part_6205_2rs",
    "6205 2RS — 2 nos",
    2,
    "paper_photo",
    0.85,
    21,
    true,
  ],
  ["inv_demo_03", "org_demo_05", "part_6205_2rs", "6205 2rs 1", 1, "paper_photo", 0.82, 48, true],
  [
    "inv_demo_04",
    "org_demo_27",
    "part_6205_2rs",
    "FAG 6205-2RSR | 4 | NOS",
    4,
    "spreadsheet",
    0.97,
    6,
    true,
  ],
  [
    "inv_demo_05",
    "org_demo_14",
    "part_seal_40x62x8",
    "oil seal 40x62x8 — 10",
    10,
    "paper_photo",
    0.9,
    4,
    true,
  ],
  [
    "inv_demo_06",
    "org_demo_21",
    "part_seal_35x52x7",
    "TC SEAL 35X52X7 | 12 | NOS",
    12,
    "spreadsheet",
    0.94,
    9,
    true,
  ],
  [
    "inv_demo_07",
    "org_demo_09",
    "part_vbelt_a38",
    "A38 fenner 8",
    8,
    "confirmed_reply",
    0.95,
    2,
    true,
  ],
  [
    "inv_demo_08",
    "org_demo_29",
    "part_vbelt_b52",
    "B52 5 pcs",
    5,
    "confirmed_reply",
    0.93,
    5,
    true,
  ],
  // Low confidence: stays unpublished until a human reviews it.
  ["inv_demo_09", "org_demo_23", "part_6310_zz", "63?0 ZZ — 2", 2, "paper_photo", 0.55, 10, false],
] as const;

export async function seedMachines(sql: Tx) {
  const models = MODELS.map(({ parts: _p, ...m }) => m);
  const modelParts = MODELS.flatMap((m) =>
    m.parts.map(([part_id, qty]) => ({ model_id: m.id, part_id, qty })),
  );
  const machines = MACHINES.map(([org_id, model_id, count]) => ({ org_id, model_id, count }));
  await sql`
    insert into machine_models (id, make, model, kind)
    select * from jsonb_to_recordset(${sql.json(models)}) as r(id text, make text, model text, kind text)
    on conflict (id) do update set make = excluded.make, model = excluded.model, kind = excluded.kind`;
  await sql`
    insert into machine_model_parts (model_id, part_id, qty_per_machine)
    select * from jsonb_to_recordset(${sql.json(modelParts)}) as r(model_id text, part_id text, qty int)
    on conflict (model_id, part_id) do update set qty_per_machine = excluded.qty_per_machine`;
  await sql`
    insert into machines (id, org_id, model_id, count)
    select 'mc_' || r.org_id || '_' || r.model_id, r.org_id, r.model_id, r.count
    from jsonb_to_recordset(${sql.json(machines)}) as r(org_id text, model_id text, count int)
    on conflict (org_id, model_id) do update set count = excluded.count`;
  return machines.length;
}

export async function seedInventory(sql: Tx) {
  const rows = INVENTORY.map(
    ([id, org_id, part_id, raw_text, qty, source, confidence, days, published]) => ({
      id,
      org_id,
      part_id,
      raw_text,
      qty,
      source,
      confidence,
      days,
      published,
    }),
  );
  // confirmed_at is relative to seed time so "3 days ago" stays true for demos.
  await sql`
    insert into inventory (id, org_id, part_id, raw_text, qty, source, confidence, confirmed_at, published)
    select r.id, r.org_id, r.part_id, r.raw_text, r.qty, r.source::stock_source, r.confidence,
           now() - make_interval(days => r.days), r.published
    from jsonb_to_recordset(${sql.json(rows)}) as r(
      id text, org_id text, part_id text, raw_text text, qty int, source text, confidence float8, days int, published boolean)
    on conflict (id) do update set org_id = excluded.org_id, part_id = excluded.part_id,
      raw_text = excluded.raw_text, qty = excluded.qty, source = excluded.source,
      confidence = excluded.confidence, confirmed_at = excluded.confirmed_at, published = excluded.published`;
  return rows.length;
}

/** Not a real OTP: demo fulfilments need a hash, and nobody can derive a code from this one. */
const DEMO_OTP_HASH = createHash("sha256").update("purza-demo-fulfilment-no-otp").digest("hex");

export async function seedDemoRequests(sql: Tx) {
  const requests = REQUEST_STATES.map(({ request: r }) => ({
    id: r.id,
    buyer_org_id: r.buyerOrgId,
    raw: r.raw,
    parsed: r.parsed,
    canonical_part_id: r.parsed?.canonicalPartId ?? null,
    urgency: r.urgency,
    cost: r.downtimeCostPerHrPaise ?? null,
    cluster_id: r.location.clusterId,
    lat: r.location.lat,
    lon: r.location.lon,
    confidence: r.confidence,
    missing_questions: r.missingQuestions,
    status: r.status,
    created_at: r.createdAt,
  }));
  const candidates = REQUEST_STATES.flatMap((s) => s.candidates);
  const offers = REQUEST_STATES.flatMap((s) => s.offers);
  const fulfilments = REQUEST_STATES.flatMap((s) => (s.fulfilment ? [s.fulfilment] : []));

  await sql`
    insert into requests (id, buyer_org_id, raw, parsed, canonical_part_id, urgency, downtime_cost_per_hr_paise,
                          cluster_id, geo, confidence, missing_questions, status, is_demo, created_at, updated_at)
    select r.id, r.buyer_org_id, r.raw, r.parsed, r.canonical_part_id, r.urgency::urgency, r.cost,
           r.cluster_id, st_setsrid(st_makepoint(r.lon, r.lat), 4326)::geography, r.confidence,
           r.missing_questions, r.status::request_status, true, r.created_at, r.created_at
    from jsonb_to_recordset(${sql.json(requests)}) as r(
      id text, buyer_org_id text, raw jsonb, parsed jsonb, canonical_part_id text, urgency text, cost bigint,
      cluster_id text, lat float8, lon float8, confidence float8, missing_questions jsonb, status text, created_at timestamptz)
    on conflict (id) do update set buyer_org_id = excluded.buyer_org_id, raw = excluded.raw,
      parsed = excluded.parsed, canonical_part_id = excluded.canonical_part_id, urgency = excluded.urgency,
      downtime_cost_per_hr_paise = excluded.downtime_cost_per_hr_paise, cluster_id = excluded.cluster_id,
      geo = excluded.geo, confidence = excluded.confidence, missing_questions = excluded.missing_questions,
      status = excluded.status, is_demo = true, created_at = excluded.created_at, updated_at = now()`;

  await sql`
    insert into request_candidates (request_id, org_id, p_has, reasons, ring, distance_m, pinged_at, replied_at, reply)
    select r."requestId", r."orgId", r."pHas", r.reasons, r.ring, (r."orgMasked" ->> 'distanceM')::int,
           r."pingedAt", r."repliedAt", r.reply::candidate_reply
    from jsonb_to_recordset(${sql.json(candidates)}) as r(
      "requestId" text, "orgId" text, "pHas" float8, reasons jsonb, ring smallint, "orgMasked" jsonb,
      "pingedAt" timestamptz, "repliedAt" timestamptz, reply text)
    on conflict (request_id, org_id) do update set p_has = excluded.p_has, reasons = excluded.reasons,
      ring = excluded.ring, distance_m = excluded.distance_m, pinged_at = excluded.pinged_at,
      replied_at = excluded.replied_at, reply = excluded.reply`;

  // Clear accepted flags first so re-seeding never trips the one-accepted-offer index mid-statement.
  await sql`update offers set status = 'open' where id in ${sql(offers.map((o) => o.id))}`;
  await sql`
    insert into offers (id, request_id, org_id, part_tier, part_label, qty, price_paise, condition, eta_min, score, status)
    select r.id, r."requestId", r."orgId", r."partTier"::equiv_tier, r."partLabel", r.qty, r."pricePaise",
           r.condition::part_condition, r."etaMin", r.score, r.status::offer_status
    from jsonb_to_recordset(${sql.json(offers)}) as r(
      id text, "requestId" text, "orgId" text, "partTier" text, "partLabel" text, qty int, "pricePaise" bigint,
      condition text, "etaMin" int, score float8, status text)
    on conflict (id) do update set part_tier = excluded.part_tier, part_label = excluded.part_label,
      qty = excluded.qty, price_paise = excluded.price_paise, condition = excluded.condition,
      eta_min = excluded.eta_min, score = excluded.score, status = excluded.status`;

  await sql`
    insert into fulfilments (offer_id, request_id, mode, eta_min, otp_hash, status, track)
    select r."offerId", r."requestId", r.mode::fulfilment_mode, r."etaMin", ${DEMO_OTP_HASH},
           r.status::fulfilment_status, coalesce(r.track, '[]'::jsonb)
    from jsonb_to_recordset(${sql.json(fulfilments)}) as r(
      "offerId" text, "requestId" text, mode text, "etaMin" int, status text, track jsonb)
    on conflict (offer_id) do update set mode = excluded.mode, eta_min = excluded.eta_min,
      status = excluded.status, track = excluded.track, updated_at = now()`;

  return {
    requests: requests.length,
    candidates: candidates.length,
    offers: offers.length,
    fulfilments: fulfilments.length,
  };
}
