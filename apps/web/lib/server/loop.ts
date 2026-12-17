import { createHash, randomInt } from "node:crypto";
import {
  etaMinFor,
  isOtpShape,
  nextAction,
  parseSupplierReply,
  pingText,
  planSimReply,
  resolveAnswer,
  scoreOffers,
  shortRef,
  tierFor,
  type IntakeDeps,
  type LoopCandidate,
} from "@purza/core";
import type {
  AcceptOfferBody,
  CandidateReply,
  FulfilmentMode,
  MissingQuestion,
  ParsedPart,
  Ring,
  SimScenarioId,
} from "@purza/shared";
import type { Db, Sql } from "@/lib/db/client";
import { insertCandidates } from "@/lib/db/create-request";
import { getNormaliser } from "./engine";
import { flushMessages, logInbound, send } from "./channels";
import { emit, type EventSpec } from "./events";

/**
 * The live loop. Every operation locks the request row, applies one step of the pure engine in
 * packages/core, writes the result, sends messages through the channel layer and records events.
 * Time is passed in, so tests and the sim can drive it; tick() is safe to call as often as you like.
 */

export type LoopError = {
  ok: false;
  code: "not_found" | "conflict" | "validation";
  message: string;
};
export type LoopResult<T = object> = ({ ok: true } & T) | LoopError;

const fail = (code: LoopError["code"], message: string): LoopError => ({
  ok: false,
  code,
  message,
});
const MIN = 60_000;

const salt = () => process.env.PHONE_HASH_SALT || "purza-local-salt";
const hashOtp = (requestId: string, otp: string) =>
  createHash("sha256").update(`${salt()}:${requestId}:${otp.trim()}`).digest("hex");

type Basis = "measured" | "simulated";
type KpiKind = "first_ping" | "first_reply" | "first_confirm" | "accepted" | "delivered";

async function kpi(db: Db, requestId: string, kind: KpiKind, ts: Date, basis: Basis) {
  await db`
    insert into kpi_events (request_id, kind, ts, basis) values (${requestId}, ${kind}, ${ts}, ${basis})
    on conflict (request_id, kind) do nothing`;
}

interface ReqRow {
  id: string;
  status: string;
  buyer_org_id: string;
  raw: { kind: string; text?: string };
  parsed: ParsedPart | null;
  urgency: "line_down" | "today" | "this_week";
  missing_questions: MissingQuestion[];
  current_ring: 0 | Ring;
  search_started_at: Date | null;
  clock_speed: number;
  sim_scenario: SimScenarioId | null;
  is_demo: boolean;
  cluster_id: string;
  lat: number;
  lon: number;
  part_label: string | null;
  buyer_area: string;
}

async function lockRequest(db: Db, id: string): Promise<ReqRow | undefined> {
  const [r] = await db`
    select r.id, r.status::text as status, r.buyer_org_id, r.raw, r.parsed, r.urgency::text as urgency,
           r.missing_questions, r.current_ring, r.search_started_at, r.clock_speed, r.sim_scenario, r.is_demo,
           r.cluster_id, st_y(r.geo::geometry) as lat, st_x(r.geo::geometry) as lon,
           p.label as part_label, b.area_label as buyer_area
    from requests r
    join orgs b on b.id = r.buyer_org_id
    left join parts p on p.id = r.canonical_part_id
    where r.id = ${id}
    for update of r`;
  return r as ReqRow | undefined;
}

const basisOf = (r: ReqRow): Basis => (r.is_demo ? "simulated" : "measured");

/** Scenario time: the sim runs its clock faster than the wall clock. */
const scenarioNow = (r: ReqRow, now: Date) =>
  r.search_started_at
    ? new Date(
        r.search_started_at.getTime() +
          (now.getTime() - r.search_started_at.getTime()) * r.clock_speed,
      )
    : now;

const partLabelOf = (r: ReqRow) =>
  r.part_label ?? r.parsed?.designation ?? r.parsed?.family.replace(/_/g, " ") ?? "part";

const rupees = (paise: number) =>
  `₹${(paise / 100).toLocaleString("en-IN", { minimumFractionDigits: paise % 100 ? 2 : 0 })}`;

// ─── Outreach ───────────────────────────────────────────────────────────────

/** After createRequest: records the creation events and, when the part is known, sends the first pings. */
export async function startRequest(sql: Sql, id: string, status: string, now = new Date()) {
  await emit(
    sql,
    id,
    [
      { type: "request.created" },
      { type: status === "needs_info" ? "request.updated" : "request.parsed" },
    ],
    now,
  );
  await greetBuyer(sql, id, now);
  if (status === "searching") await advance(sql, id, now);
}

/** First reply to the buyer: the one question, or what we understood and how many shops we'll ask. */
async function greetBuyer(sql: Sql, id: string, now: Date) {
  const [r] = await sql`
    select r.status::text as status, r.parsed, r.missing_questions, p.label,
           (select count(*)::int from request_candidates c where c.request_id = r.id and c.ring=1) as n
    from requests r left join parts p on p.id = r.canonical_part_id where r.id = ${id}`;
  if (!r) return;
  const ref = shortRef(id);
  const q = (r.missing_questions as MissingQuestion[])[0];
  if (r.status === "needs_info" && q) {
    await send(sql, { requestId: id, orgId: null, text: q.text, buttons: questionButtons(q) }, now);
    return;
  }
  const part = r.label ?? r.parsed?.designation ?? "your part";
  const text = r.n
    ? `Got it (${ref}): ${r.parsed?.qty ?? 1} × ${part}. Asking ${r.n} shops nearby, closest first. Offers will come here.`
    : `Got it (${ref}): ${part}. No shop in our network lists this yet; we'll keep looking.`;
  await send(sql, { requestId: id, orgId: null, text }, now);
}

/** Inline buttons. Callback data stays under Telegram's 64-byte limit. */
const pingButtons = (requestId: string, r: ReqRow) => [
  [
    {
      label: `✅ Have ${r.parsed?.qty ?? 1} × ${r.parsed?.brandPref ?? ""} ${r.parsed?.designation ?? "requested part"}`,
      data: `rep:${requestId}:1`,
    },
    { label: "❌ Don't have", data: `rep:${requestId}:2` },
  ],
];
const questionButtons = (q: MissingQuestion) =>
  q.choices?.map((c, i) => [{ label: c, data: `ans:${i + 1}` }]);

/** Pings due rings and fails the request when nobody is left. Idempotent. */
export async function advance(sql: Sql, requestId: string, now = new Date()): Promise<void> {
  await sql.begin(async (tx) => {
    const r = await lockRequest(tx, requestId);
    if (!r || (r.status !== "searching" && r.status !== "offers") || !r.search_started_at) return;

    const rows = await tx`
      select c.org_id, c.ring, c.pinged_at, c.reply::text as reply, c.p_has, o.type::text as type,
             o.contact_via::text as contact_via
      from request_candidates c join orgs o on o.id = c.org_id
      where c.request_id = ${requestId}`;
    const info = new Map(rows.map((c) => [c.org_id as string, c]));
    const candidates: LoopCandidate[] = rows.map((c) => ({
      orgId: c.org_id,
      ring: c.ring as Ring,
      pingedAt: c.pinged_at ?? undefined,
      reply: (c.reply ?? undefined) as CandidateReply | undefined,
    }));
    const [{ n: openOffers }] = (await tx`
      select count(*)::int as n from offers where request_id = ${requestId} and status = 'open'`) as never as [
      { n: number },
    ];

    const primary = rows
      .filter((row) => row.ring === 1)
      .sort((a, b) => b.p_has - a.p_has || String(a.org_id).localeCompare(b.org_id))[0]?.org_id;
    const specs: EventSpec[] = [];
    let ring = r.current_ring;
    const ref = shortRef(requestId);
    for (let step = 0; step < 6; step++) {
      const action = nextAction(
        {
          status: r.status as "searching" | "offers",
          searchStartedAt: r.search_started_at,
          currentRing: ring,
          hasOffer: openOffers > 0,
          candidates,
        },
        scenarioNow(r, now),
      );
      if (action.kind === "none") break;

      if (action.kind === "fail") {
        await tx`
          update requests set status = 'failed', fail_reason = ${action.reason}, updated_at = ${now}
          where id = ${requestId}`;
        const why = {
          no_suppliers: "no supplier in our network lists this part",
          all_declined: "every supplier we asked said they don't have it",
          timed_out: "no supplier confirmed within 20 minutes",
        }[action.reason];
        await send(
          tx,
          {
            requestId,
            orgId: null,
            text: `Sorry — ${why} (request ${ref}). We'll tell you if it turns up.`,
          },
          now,
        );
        specs.push({ type: "request.updated" });
        break;
      }

      // ping
      if (action.orgIds.length) {
        await tx`
          update request_candidates set pinged_at = ${now}
          where request_id = ${requestId} and org_id in ${tx(action.orgIds)} and pinged_at is null`;
      }
      for (const c of candidates) if (action.orgIds.includes(c.orgId)) c.pingedAt = now;
      if (action.ring > ring) {
        ring = action.ring;
        await tx`update requests set current_ring = ${ring}, updated_at = ${now} where id = ${requestId}`;
        if (ring > 1)
          specs.push({ type: "ring.escalated", ring, candidatesAdded: action.orgIds.length });
      }
      const text = pingText({
        partLabel: [
          r.parsed?.brandPref,
          partLabelOf(r),
          r.parsed?.acceptsUsed ? "· used OK" : "· new only",
        ]
          .filter(Boolean)
          .join(" "),
        qty: r.parsed?.qty ?? 1,
        areaLabel: r.buyer_area,
        urgency: r.urgency,
        acceptsEquivalent: r.parsed?.acceptsEquivalent ?? true,
        ref,
      });
      for (const orgId of action.orgIds) {
        await send(tx, { requestId, orgId, text, buttons: pingButtons(requestId, r) }, now);
        specs.push({ type: "candidate.pinged", orgId });
        const c = info.get(orgId)!;
        if (r.sim_scenario || c.contact_via === "sim") {
          const plan =
            (r.sim_scenario === "hingna-bearing" || r.sim_scenario === "equivalent-only") &&
            orgId === primary
              ? {
                  delaySec: 25,
                  text:
                    r.sim_scenario === "equivalent-only"
                      ? "NBC 12 pcs hai ₹365"
                      : "SKF 12 pcs hai ₹420",
                }
              : planSimReply(
                  { requestId, orgId, type: c.type, pHas: c.p_has, ring: c.ring },
                  r.sim_scenario ?? "hingna-bearing",
                );
          if (plan) {
            const due = new Date(now.getTime() + (plan.delaySec * 1000) / r.clock_speed);
            await tx`
              insert into sim_inbox (request_id, org_id, body, due_at)
              values (${requestId}, ${orgId}, ${plan.text}, ${due})`;
          }
        }
      }
      if (action.orgIds.length) await kpi(tx, requestId, "first_ping", now, basisOf(r));
    }
    await emit(tx, requestId, specs, now);
  });
}

// ─── Supplier replies ───────────────────────────────────────────────────────

export type ReplyOutcome = "offer" | "partial" | "declined" | "unreadable" | "handover" | "ignored";

/** A supplier's message about a request: a stock answer, a price, or the handover code. */
export async function recordReply(
  sql: Sql,
  requestId: string,
  orgId: string,
  text: string,
  now = new Date(),
): Promise<LoopResult<{ outcome: ReplyOutcome }>> {
  // The handover code goes through its own path (it has its own lock and attempt counter).
  if (isOtpShape(text)) {
    const [f] = await sql`
      select f.status::text as status from fulfilments f join offers o on o.id = f.offer_id
      where f.request_id = ${requestId} and o.org_id = ${orgId}`;
    if (f && f.status !== "delivered") {
      await logInbound(sql, requestId, orgId, text, now);
      const res = await confirmHandover(sql, requestId, text, now);
      return res.ok ? { ok: true, outcome: "handover" } : res;
    }
  }

  return sql.begin(async (tx): Promise<LoopResult<{ outcome: ReplyOutcome }>> => {
    const r = await lockRequest(tx, requestId);
    if (!r) return fail("not_found", `No request ${requestId}`);
    const [c] = await tx`
      select c.pinged_at, c.replied_at,c.reply::text as reply, c.distance_m, o.trust_score
      from request_candidates c join orgs o on o.id = c.org_id
      where c.request_id = ${requestId} and c.org_id = ${orgId}`;
    if (!c?.pinged_at) return fail("not_found", `${orgId} was not asked about ${requestId}`);
    await logInbound(tx, requestId, orgId, text, now);

    const ref = shortRef(requestId);
    if (r.status !== "searching" && r.status !== "offers") {
      await send(tx, { requestId, orgId, text: `Thanks! Request ${ref} is already closed.` }, now);
      return { ok: true, outcome: "ignored" };
    }
    const [existing] = await tx`
      select id, part_label, part_tier, condition, price_paise from offers where request_id = ${requestId} and org_id = ${orgId} and status='open'`;

    const reply = parseSupplierReply(text, { designation: r.parsed?.designation });
    const parsed = r.parsed;
    const wantQty = parsed?.qty ?? 1;
    const marking = getNormaliser().parse(text);
    const wrongPart =
      marking.kind === "match" &&
      parsed?.canonicalPartId &&
      marking.partId !== parsed.canonicalPartId;
    // A first reply containing just a number does not confirm the requested brand.
    const priceOnly =
      !existing &&
      !c.replied_at &&
      parsed?.brandPref &&
      reply?.kind === "price" &&
      !reply.brand &&
      !reply.qty &&
      !/(?:\b(?:yes|have|hai|haan|available|stock)\b|हाँ|है|आहे)/i.test(text);
    const condition = reply?.condition ?? existing?.condition ?? "new";
    const tier = reply?.brand
      ? tierFor(reply.brand, parsed?.brandPref)
      : (existing?.part_tier ?? "exact");
    if (
      !reply ||
      priceOnly ||
      (reply.kind !== "dont_have" &&
        (wrongPart ||
          (!parsed?.acceptsEquivalent && tier !== "exact") ||
          (!parsed?.acceptsUsed && condition !== "new")))
    ) {
      await send(
        tx,
        {
          requestId,
          orgId,
          text: `Please confirm ${wantQty} × ${parsed?.brandPref ?? ""} ${partLabelOf(r)} ${parsed?.acceptsUsed ? "" : "(new only)"} for ${ref}. Reply 1 for this exact request or 2 to decline.`,
        },
        now,
      );
      return { ok: true, outcome: "unreadable" };
    }

    const specs: EventSpec[] = [];
    const [current] =
      await tx`select qty from inventory where org_id=${orgId} and part_id=${parsed?.canonicalPartId ?? null} and published and qty>0 order by confirmed_at desc limit 1`;
    const available = reply.qty ?? current?.qty;
    // A partial reply retains its timestamp and no confirmation. Price alone cannot resolve it.
    const needsQuantity =
      !!c.replied_at && !c.reply && reply.qty === undefined && reply.kind === "price";
    const partial =
      reply.kind !== "dont_have" && (needsQuantity || (available != null && available < wantQty));
    await tx`
      update request_candidates set reply = ${partial ? null : reply.kind}, replied_at = coalesce(replied_at,${now})
      where request_id = ${requestId} and org_id = ${orgId}`;
    specs.push({ type: "candidate.replied", orgId });
    await kpi(tx, requestId, "first_reply", now, basisOf(r));

    if (existing && (partial || reply.kind === "dont_have")) {
      await tx`update offers set status='released' where id=${existing.id}`;
      await tx`update requests set status='searching', updated_at=${now} where id=${requestId} and not exists(select 1 from offers where request_id=${requestId} and status='open')`;
      specs.push({ type: "offer.released", offerId: existing.id }, { type: "request.updated" });
    }
    if (partial) {
      await send(
        tx,
        {
          requestId,
          orgId,
          text: `${needsQuantity ? "Quantity still missing" : `Only ${available} of ${wantQty}`} for ${ref}. Can you supply the full quantity? Reply with the quantity in pcs or 2 to decline.`,
        },
        now,
      );
      await emit(tx, requestId, specs, now);
      return { ok: true, outcome: "partial" };
    }
    if (!existing || reply.kind === "dont_have" || reply.qty !== undefined)
      await learnStock(tx, orgId, parsed?.canonicalPartId, reply, text, now);

    if (reply.kind === "dont_have") {
      await send(tx, { requestId, orgId, text: `Thanks for letting us know (${ref}).` }, now);
      await emit(tx, requestId, specs, now);
      return { ok: true, outcome: "declined" };
    }

    const label = reply.brand
      ? `${reply.brand} ${partLabelOf(r)}`
      : (existing?.part_label ?? [parsed?.brandPref, partLabelOf(r)].filter(Boolean).join(" "));
    const quote = reply.pricePaise ?? (existing?.price_paise ? Number(existing.price_paise) : null);
    const offerId = existing?.id ?? `off_${crypto.randomUUID().replace(/-/g, "").slice(0, 20)}`;
    const etaMin = etaMinFor(c.distance_m);
    await tx`
      insert into offers (id, request_id, org_id, part_id, part_tier, part_label, qty, price_paise,
                          condition, eta_min, score, status, created_at)
      values (${offerId}, ${requestId}, ${orgId}, ${r.parsed?.canonicalPartId ?? null},
              ${tier}, ${label}, ${wantQty},
              ${quote}, ${condition}, ${etaMin}, 0, 'open', ${now})
      on conflict(id) do update set price_paise=excluded.price_paise, condition=excluded.condition,
        part_tier=excluded.part_tier, part_label=excluded.part_label`;

    // Re-score every open offer: price fit is relative to the cheapest.
    const open = await tx`
      select f.id, f.eta_min, f.price_paise::float8 as price, f.part_tier::text as tier, o.trust_score,
             c.pinged_at, c.replied_at
      from offers f join orgs o on o.id = f.org_id
      join request_candidates c on c.request_id = f.request_id and c.org_id = f.org_id
      where f.request_id = ${requestId} and f.status = 'open'`;
    const scores = scoreOffers(
      open.map((o) => ({
        id: o.id,
        etaMin: o.eta_min,
        pricePaise: o.price ?? undefined,
        trustScore: o.trust_score,
        tier: o.tier,
        replyMin: ((o.replied_at - o.pinged_at) / MIN) * r.clock_speed,
      })),
    );
    for (const [id, score] of scores) await tx`update offers set score = ${score} where id = ${id}`;

    if (r.status === "searching") {
      await tx`update requests set status = 'offers', updated_at = ${now} where id = ${requestId}`;
      specs.push({ type: "request.updated" });
    }
    specs.push({ type: "offer.created", offerId });
    await kpi(tx, requestId, "first_confirm", now, basisOf(r));

    const price = quote
      ? `${rupees(quote)} each · ${rupees(quote * wantQty)} total`
      : "price on request";
    await send(
      tx,
      {
        requestId,
        orgId,
        text: `Got it — your offer for ${ref} is with the buyer. Send a new unit price to update it.`,
      },
      now,
    );
    await send(
      tx,
      {
        requestId,
        orgId: null,
        buttons: [
          [
            quote
              ? {
                  label: `${tier === "exact" ? "✅ Accept" : "Review alternative"} ${label} · ${price}`,
                  data: `${tier === "exact" ? "acc" : "rev"}:${offerId}:${quote}`,
                }
              : { label: "Ask for price", data: `ask:${offerId}` },
          ],
        ],
        text: `${existing ? "Updated" : "New"} offer for ${ref}: ${wantQty} × ${label} (${condition}, ${tier}), ${price}, about ${etaMin} min away (${c.distance_m >= 1000 ? `${(c.distance_m / 1000).toFixed(1)} km` : `${c.distance_m} m`}).`,
      },
      now,
    );
    await emit(tx, requestId, specs, now);
    return { ok: true, outcome: "offer" };
  });
}

async function learnStock(
  db: Db,
  orgId: string,
  partId: string | undefined,
  reply: { kind: string; qty?: number | undefined },
  text: string,
  now: Date,
) {
  if (!partId) return;
  if (reply.kind === "dont_have") {
    await db`update inventory set qty = 0, confirmed_at = ${now}
             where org_id = ${orgId} and part_id = ${partId} and published`;
    return;
  }
  if (reply.qty === undefined) {
    const known =
      await db`update inventory set confirmed_at=${now} where org_id=${orgId} and part_id=${partId} and published and qty>0 returning qty`;
    if (known.length) return;
  }
  await db`update inventory set published = false where org_id = ${orgId} and part_id = ${partId} and published`;
  await db`
    insert into inventory (org_id, part_id, raw_text, qty, source, confidence, confirmed_at, published, created_at)
    values (${orgId}, ${partId}, ${text}, ${reply.qty ?? null}, 'confirmed_reply', 0.95, ${now}, true, ${now})`;
}

/** Confirmed availability without a price. The next supplier reply updates the same offer. */
export async function requestPrice(
  sql: Sql,
  offerId: string,
  chat?: string,
  now = new Date(),
): Promise<LoopResult> {
  return sql.begin(async (tx): Promise<LoopResult> => {
    const [offer] =
      await tx`select f.org_id,f.request_id,r.buyer_chat_id,r.is_demo,r.sim_scenario,r.clock_speed
    from offers f join requests r on r.id=f.request_id
    where f.id=${offerId} and f.status='open' and f.price_paise is null and r.status='offers' for update of r`;
    if (!offer || (chat ? offer.buyer_chat_id !== chat : !offer.is_demo || !offer.sim_scenario))
      return fail("conflict", "This quote has changed.");
    const requestId = offer.request_id,
      orgId = offer.org_id;
    const text = `Please send your price per piece for ${shortRef(requestId)}.`;
    const [recent] =
      await tx`select id from messages where request_id=${requestId} and org_id=${orgId} and body=${text} and created_at>${new Date(+now - 60000)}`;
    if (recent) return { ok: true };
    await send(tx, { requestId, orgId, text }, now);
    if (offer.sim_scenario)
      await tx`insert into sim_inbox(request_id,org_id,body,due_at) values(${requestId},${orgId},'₹410',${new Date(+now + 30000 / offer.clock_speed)})`;
    return { ok: true };
  });
}

// ─── Buyer decisions ────────────────────────────────────────────────────────

/** Accepts one offer: locks it, releases the rest, reveals the supplier and issues the handover code. */
export async function acceptOffer(
  sql: Sql,
  offerId: string,
  mode: FulfilmentMode,
  now = new Date(),
  terms: Omit<AcceptOfferBody, "mode"> = {},
): Promise<LoopResult<{ requestId: string }>> {
  return sql.begin(async (tx): Promise<LoopResult<{ requestId: string }>> => {
    const [o] = await tx`select request_id from offers where id = ${offerId}`;
    if (!o) return fail("not_found", `No offer ${offerId}`);
    const requestId = o.request_id as string;
    const r = await lockRequest(tx, requestId);
    const [offer] = await tx`
      select f.status::text as status, f.org_id, f.part_label, f.part_id, f.qty, f.condition, f.part_tier, f.price_paise::float8 as price,
             c.distance_m, org.name, org.address_label, org.contact_via::text as contact_via
      from offers f
      join request_candidates c on c.request_id = f.request_id and c.org_id = f.org_id
      join orgs org on org.id = f.org_id
      where f.id = ${offerId}`;
    if (!r || !offer) return fail("not_found", `No offer ${offerId}`);
    if (offer.status !== "open" || r.status !== "offers") {
      return fail("conflict", `Offer ${offerId} is ${offer.status}; request is ${r.status}`);
    }

    if (!(offer.price > 0)) return fail("conflict", "Ask the supplier for a unit price first.");
    if (terms.expectedPricePaise !== undefined && terms.expectedPricePaise !== offer.price)
      return fail("conflict", "The price has changed. Review the latest quote.");
    if (offer.part_tier !== "exact" && !terms.reviewed)
      return fail("conflict", "Review the alternative brand before accepting.");

    if (
      offer.qty !== (r.parsed?.qty ?? 1) ||
      offer.part_id !== (r.parsed?.canonicalPartId ?? null) ||
      (!r.parsed?.acceptsUsed && offer.condition !== "new") ||
      (!r.parsed?.acceptsEquivalent && offer.part_tier !== "exact")
    )
      return fail("conflict", "Offer no longer matches your request");
    // Lock the current stock before counting outstanding reservations across requests.
    const [stock] =
      await tx`select qty from inventory where org_id=${offer.org_id} and part_id=${offer.part_id} and published order by confirmed_at desc limit 1 for update`;
    if (stock?.qty != null) {
      const [held] =
        await tx`select coalesce(sum(o.qty),0)::int as qty from offers o join requests r on r.id=o.request_id
        where o.org_id=${offer.org_id} and o.part_id=${offer.part_id} and o.status='accepted' and r.status='fulfilling'`;
      if (stock.qty - held!.qty < offer.qty)
        return fail("conflict", "Stock changed. Choose a different offer.");
    }
    await tx`update offers set status = 'accepted', accepted_at = ${now} where id = ${offerId}`;
    const released = await tx`
      update offers set status = 'released'
      where request_id = ${requestId} and status = 'open' and id <> ${offerId}
      returning id, org_id`;
    const otp = String(randomInt(0, 1_000_000)).padStart(6, "0");
    const etaMin = etaMinFor(offer.distance_m, mode);
    await tx`
      insert into fulfilments (offer_id, request_id, mode, eta_min, otp_hash, status, created_at, updated_at)
      values (${offerId}, ${requestId}, ${mode}, ${etaMin}, ${hashOtp(requestId, otp)}, 'assigned', ${now}, ${now})`;
    await tx`update requests set status = 'fulfilling', updated_at = ${now} where id = ${requestId}`;
    await kpi(tx, requestId, "accepted", now, basisOf(r));

    const ref = shortRef(requestId);
    const how =
      mode === "rider"
        ? "A rider will collect it"
        : mode === "loan"
          ? "It is a loan"
          : "The buyer will pick it up";
    await send(
      tx,
      {
        requestId,
        orgId: null,
        text: `Accepted for ${ref}: ${offer.part_label} from ${offer.name}, ${offer.address_label}. About ${etaMin} min. Your handover code is ${otp} — give it only when you have the part in hand.`,
      },
      now,
    );
    await send(
      tx,
      {
        requestId,
        orgId: offer.org_id,
        text: `The buyer accepted your offer for ${ref}. ${how}. At handover, ask for the 6-digit code and send it here.`,
      },
      now,
    );
    // Simulated shops have no phone: they "arrive" and type the code themselves. In a scripted run
    // that takes the real ETA on the scenario clock; on a live chat, 90 s so a demo doesn't stall.
    if (r.sim_scenario || offer.contact_via === "sim") {
      const due = new Date(
        now.getTime() + (r.sim_scenario ? (etaMin * MIN) / r.clock_speed : SIM_HANDOVER_MS),
      );
      await tx`
        insert into sim_inbox (request_id, org_id, body, due_at)
        values (${requestId}, ${offer.org_id}, ${otp}, ${due})`;
    }
    for (const x of released) {
      await send(
        tx,
        { requestId, orgId: x.org_id, text: `Thanks! The buyer chose another offer for ${ref}.` },
        now,
      );
    }
    await emit(
      tx,
      requestId,
      [
        { type: "offer.accepted", offerId },
        ...released.map((x) => ({ type: "offer.released" as const, offerId: x.id as string })),
        { type: "fulfilment.updated" },
        { type: "request.updated" },
      ],
      now,
    );
    return { ok: true, requestId };
  });
}

const MAX_OTP_ATTEMPTS = 5;
const SIM_HANDOVER_MS = 90_000;

/** The supplier (or buyer) enters the handover code: part delivered, request done, trust goes up. */
export async function confirmHandover(
  sql: Sql,
  requestId: string,
  otp: string,
  now = new Date(),
): Promise<LoopResult> {
  return sql.begin(async (tx): Promise<LoopResult> => {
    const r = await lockRequest(tx, requestId);
    const [f] = await tx`
      select f.offer_id, f.status::text as status, f.otp_hash, f.otp_attempts, o.org_id, o.part_id,o.qty
      from fulfilments f join offers o on o.id = f.offer_id
      where f.request_id = ${requestId} for update of f`;
    if (!r || !f) return fail("not_found", `No handover pending for ${requestId}`);
    if (f.status === "delivered") return fail("conflict", "Already delivered");
    if (f.otp_attempts >= MAX_OTP_ATTEMPTS)
      return fail("conflict", "Too many wrong codes; contact support");
    if (hashOtp(requestId, otp) !== f.otp_hash) {
      await tx`update fulfilments set otp_attempts = otp_attempts + 1 where offer_id = ${f.offer_id}`;
      return fail("validation", "Wrong handover code");
    }
    await tx`
      update fulfilments set status = 'delivered', delivered_at = ${now}, updated_at = ${now}
      where offer_id = ${f.offer_id}`;
    await tx`update inventory set qty=greatest(0,qty-${f.qty}), confirmed_at=${now}
        where org_id=${f.org_id} and part_id=${f.part_id} and published and qty is not null`;
    await tx`update requests set status = 'done', updated_at = ${now} where id = ${requestId}`;
    await tx`
      update orgs set fills = fills + 1, trust_score = least(1, trust_score + 0.02), updated_at = ${now}
      where id = ${f.org_id}`;
    await tx`insert into trust_events (org_id, kind, request_id) values (${f.org_id}, 'fill', ${requestId})`;
    await kpi(tx, requestId, "delivered", now, basisOf(r));
    const ref = shortRef(requestId);
    await send(
      tx,
      { requestId, orgId: null, text: `Handover done for ${ref}. Hope the line is running again!` },
      now,
    );
    await send(
      tx,
      { requestId, orgId: f.org_id, text: `Handover confirmed for ${ref}. Thank you!` },
      now,
    );
    await emit(tx, requestId, [{ type: "fulfilment.updated" }, { type: "request.updated" }], now);
    return { ok: true };
  });
}

/** The buyer answers the open question; when the part is now known, the search starts. */
export async function answerQuestion(
  sql: Sql,
  requestId: string,
  questionId: string,
  answer: string,
  deps: IntakeDeps,
  now = new Date(),
): Promise<LoopResult> {
  const res = await sql.begin(async (tx): Promise<LoopResult> => {
    const r = await lockRequest(tx, requestId);
    if (!r) return fail("not_found", `No request ${requestId}`);
    const q = r.missing_questions[0];
    if (r.status !== "needs_info" || !q) return fail("conflict", `Request is ${r.status}`);
    if (q.id !== questionId) return fail("conflict", "That question is no longer open");
    await logInbound(tx, requestId, null, answer, now);

    const next = await resolveAnswer(q, answer, r.raw.text ?? "", deps);
    if (next.question) {
      await tx`
        update requests set parsed = ${tx.json(next.parsed as never)}, confidence = ${next.confidence},
               missing_questions = ${tx.json([next.question] as never)}, updated_at = ${now}
        where id = ${requestId}`;
      await send(
        tx,
        {
          requestId,
          orgId: null,
          text: next.question.text,
          buttons: questionButtons(next.question),
        },
        now,
      );
      await emit(tx, requestId, [{ type: "request.updated" }], now);
      return { ok: true };
    }
    await tx`
      update requests set parsed = ${tx.json(next.parsed as never)}, confidence = ${next.confidence},
             canonical_part_id = ${next.parsed.canonicalPartId ?? null}, missing_questions = '[]'::jsonb,
             status = 'searching', search_started_at = ${now}, updated_at = ${now}
      where id = ${requestId}`;
    await insertCandidates(tx, {
      requestId,
      buyerOrgId: r.buyer_org_id,
      parsed: next.parsed,
      location: { clusterId: r.cluster_id, lat: r.lat, lon: r.lon },
      now,
    });
    await emit(tx, requestId, [{ type: "request.parsed" }], now);
    return { ok: true };
  });
  if (!res.ok) return res;
  // Search started (no follow-up question): tell the buyer, then ping.
  const [after] = await sql`select status::text as status from requests where id = ${requestId}`;
  if (after?.status === "searching") await greetBuyer(sql, requestId, now);
  await advance(sql, requestId, now);
  return res;
}

// ─── Clock ──────────────────────────────────────────────────────────────────

/** Delivers simulated supplier replies that are due. */
export async function deliverSimReplies(
  sql: Sql,
  now = new Date(),
  requestId?: string,
): Promise<number> {
  const due = await sql`
    update sim_inbox set due_at = ${new Date(now.getTime() + 60000)}
    where id in (
      select id from sim_inbox
      where delivered_at is null and due_at <= ${now}
        ${requestId ? sql`and request_id = ${requestId}` : sql``}
      order by due_at, id
      for update skip locked)
    returning id,request_id, org_id, body`;
  for (const m of due) {
    const result = await recordReply(sql, m.request_id, m.org_id, m.body, now);
    if (result.ok) await sql`update sim_inbox set delivered_at=${now} where id=${m.id}`;
  }
  return due.length;
}

/**
 * One turn of the clock: sim replies, then escalation/timeouts for every open request (or one).
 * Called by GET /api/requests/:id, the sim, and /api/cron/tick (any free pinger can hit it).
 */
export async function tick(sql: Sql, now = new Date(), requestId?: string) {
  const replies = await deliverSimReplies(sql, now, requestId);
  const open = await sql`
    select id from requests
    where status in ('searching', 'offers') ${requestId ? sql`and id = ${requestId}` : sql``}
    order by created_at limit 200`;
  for (const r of open) await advance(sql, r.id, now);
  await flushMessages(sql);
  return { replies, advanced: open.length };
}
