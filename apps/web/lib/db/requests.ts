import { RequestState, type ListRequestsQuery, type PartRequest } from "@purza/shared";
import type { Db } from "./client";

/** GET /api/requests/:id. Returns null when the request does not exist. Output is validated. */

const iso = (d: Date | null) => (d ? d.toISOString() : undefined);
/** Drops undefined/null optionals so the payload matches the contract exactly. */
const compact = <T extends Record<string, unknown>>(o: T) =>
  Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== null)) as T;

const REQUEST_COLS = `id, buyer_org_id, raw, parsed, urgency, downtime_cost_per_hr_paise::float8 as cost,
  cluster_id, st_y(geo::geometry) as lat, st_x(geo::geometry) as lon,
  confidence, missing_questions, status, created_at`;

type Row = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

function toPartRequest(r: Row): PartRequest {
  return {
    ...compact({
      id: r.id,
      buyerOrgId: r.buyer_org_id,
      raw: r.raw,
      urgency: r.urgency,
      downtimeCostPerHrPaise: r.cost,
      location: { clusterId: r.cluster_id, lat: r.lat, lon: r.lon },
      confidence: r.confidence,
      missingQuestions: r.missing_questions,
      status: r.status,
      createdAt: iso(r.created_at),
    }),
    // Contract: null (not absent) while parsing.
    parsed: r.parsed ?? null,
  } as PartRequest;
}

/** GET /api/requests: newest first. Over HTTP only sandbox requests are listed (see sandbox.ts). */
export async function listRequests(
  sql: Db,
  q: ListRequestsQuery,
  opts: { simOnly?: boolean } = {},
): Promise<PartRequest[]> {
  const rows = await sql`
    select ${sql.unsafe(REQUEST_COLS)} from requests
    where true
    ${q.status ? sql`and status = ${q.status}` : sql``}
    ${opts.simOnly ? sql`and (sim_scenario is not null or (is_demo and buyer_chat_id is null))` : sql``}
    order by created_at desc, id limit ${q.limit}`;
  return rows.map(toPartRequest);
}

export async function getRequestState(sql: Db, id: string): Promise<RequestState | null> {
  const [r] = await sql`select ${sql.unsafe(REQUEST_COLS)} from requests where id = ${id}`;
  if (!r) return null;

  const [candidates, offers, fulfilments] = await Promise.all([
    sql`
      select c.*, o.type as org_type, o.area_label
      from request_candidates c join orgs o on o.id = c.org_id
      where c.request_id = ${id}
      order by c.p_has desc, c.pinged_at asc nulls last, c.org_id`,
    sql`
      select *, price_paise::float8 as price
      from v_offers_masked where request_id = ${id}
      order by score desc, created_at, id`,
    sql`select * from fulfilments where request_id = ${id}`,
  ]);

  return RequestState.parse({
    request: toPartRequest(r),
    candidates: candidates.map((c) =>
      compact({
        requestId: c.request_id,
        orgId: c.org_id,
        orgMasked: { type: c.org_type, areaLabel: c.area_label, distanceM: c.distance_m },
        pHas: c.p_has,
        reasons: c.reasons,
        ring: c.ring,
        pingedAt: iso(c.pinged_at),
        repliedAt: iso(c.replied_at),
        reply: c.reply,
      }),
    ),
    offers: offers.map((o) =>
      compact({
        id: o.id,
        requestId: o.request_id,
        orgId: o.org_id,
        orgMasked: { type: o.org_type, areaLabel: o.area_label, distanceM: o.distance_m },
        orgRevealed:
          o.status === "accepted"
            ? compact({
                name: o.org_name,
                addressLabel: o.org_address_label,
                gstin: o.org_gstin,
                contactVia: o.org_contact_via,
              })
            : undefined,
        partTier: o.part_tier,
        partLabel: o.part_label,
        qty: o.qty,
        pricePaise: o.price,
        condition: o.condition,
        etaMin: o.eta_min,
        trust: { score: o.trust_score, fills: o.fills, gstVerified: o.gst_verified },
        // TODO(phase 4): signed Storage URL from proof_photo_path.
        score: o.score,
        status: o.status,
      }),
    ),
    fulfilment: fulfilments[0]
      ? compact({
          offerId: fulfilments[0].offer_id,
          requestId: fulfilments[0].request_id,
          mode: fulfilments[0].mode,
          etaMin: fulfilments[0].eta_min,
          otpRequired: true,
          status: fulfilments[0].status,
          track: fulfilments[0].track.length ? fulfilments[0].track : undefined,
        })
      : null,
  });
}
