import { intake, rankCandidates, type IntakeDeps } from "@purza/core";
import type {
  CreateRequestBody,
  GeoPoint,
  ParsedPart,
  PartRequest,
  RequestStatus,
  SimScenarioId,
} from "@purza/shared";
import type { Db, Sql } from "./client";
import { loadOrgFacts } from "./match";

/**
 * POST /api/requests: parse the message, store the request and, when the part is identified,
 * its ranked candidates, all in one transaction. The live loop (lib/server/loop.ts) then pings.
 */

export type CreateResult =
  | { ok: true; id: string; status: RequestStatus }
  | { ok: false; code: "not_found"; message: string };

export interface CreateOptions {
  now?: Date;
  /** Simulation: scenario clock speed and scenario id. */
  clockSpeed?: number;
  simScenario?: SimScenarioId;
  /** The buyer's chat, stored with the row so a chat request is never briefly chat-less. */
  buyerChatId?: string;
}

const newId = () => `req_${crypto.randomUUID().replace(/-/g, "").slice(0, 20)}`;

/** Ranks every possible supplier for the part and stores the shortlist. Returns how many. */
export async function insertCandidates(
  db: Db,
  q: { requestId: string; buyerOrgId: string; parsed: ParsedPart; location: GeoPoint; now: Date },
): Promise<number> {
  const candidates = rankCandidates(
    await loadOrgFacts(db, {
      buyerOrgId: q.buyerOrgId,
      family: q.parsed.family,
      ...(q.parsed.canonicalPartId ? { partId: q.parsed.canonicalPartId } : {}),
    }),
    {
      requestId: q.requestId,
      family: q.parsed.family,
      clusterId: q.location.clusterId,
      lat: q.location.lat,
      lon: q.location.lon,
      now: q.now,
    },
  );
  if (!candidates.length) return 0;
  const rows = candidates.map((c) => ({
    request_id: q.requestId,
    org_id: c.orgId,
    p_has: c.pHas,
    reasons: c.reasons,
    ring: c.ring,
    distance_m: c.distanceM,
  }));
  await db`
    insert into request_candidates (request_id, org_id, p_has, reasons, ring, distance_m)
    select r.request_id, r.org_id, r.p_has, r.reasons, r.ring, r.distance_m
    from jsonb_to_recordset(${db.json(rows as never)})
      as r(request_id text, org_id text, p_has float8, reasons jsonb, ring smallint, distance_m int)
    on conflict (request_id, org_id) do nothing`;
  return rows.length;
}

export async function createRequest(
  sql: Sql,
  body: CreateRequestBody,
  deps: IntakeDeps,
  opts: CreateOptions = {},
): Promise<CreateResult> {
  const now = opts.now ?? new Date();
  const [buyer] = await sql`
    select id, cluster_id, st_y(geo::geometry) as lat, st_x(geo::geometry) as lon, is_demo
    from orgs where id = ${body.buyerOrgId}`;
  if (!buyer) return { ok: false, code: "not_found", message: `No org ${body.buyerOrgId}` };
  if (!body.location && !buyer.cluster_id) {
    return {
      ok: false,
      code: "not_found",
      message: `Org ${body.buyerOrgId} has no cluster; send location`,
    };
  }
  const location: GeoPoint = body.location ?? {
    clusterId: buyer.cluster_id,
    lat: buyer.lat,
    lon: buyer.lon,
  };

  const parsed = await intake(body.raw, deps);
  const status: RequestStatus = parsed.question ? "needs_info" : "searching";
  const urgency: PartRequest["urgency"] = body.urgency ?? parsed.urgency ?? "today";
  // Honesty: a number is "measured" only between real orgs. A demo buyer, or a scripted run, makes it
  // simulated (demo suppliers reply from the simulator, so their timings are not real either).
  const simulated = !!opts.simScenario || buyer.is_demo;
  const basis = simulated ? "simulated" : "measured";

  const id = newId();
  const raw = parsed.transcript ? { ...body.raw, text: parsed.transcript } : body.raw;
  await sql.begin(async (tx) => {
    await tx`
      insert into requests (id, buyer_org_id, raw, parsed, canonical_part_id, urgency, downtime_cost_per_hr_paise,
                            cluster_id, geo, confidence, missing_questions, status, search_started_at,
                            clock_speed, sim_scenario, is_demo, buyer_chat_id, created_at, updated_at)
      values (${id}, ${body.buyerOrgId}, ${tx.json(raw as never)}, ${tx.json(parsed.parsed as never)},
              ${parsed.parsed.canonicalPartId ?? null}, ${urgency}, ${body.downtimeCostPerHrPaise ?? null},
              ${location.clusterId}, st_setsrid(st_makepoint(${location.lon}, ${location.lat}), 4326)::geography,
              ${parsed.confidence}, ${tx.json((parsed.question ? [parsed.question] : []) as never)}, ${status},
              ${status === "searching" ? now : null}, ${opts.clockSpeed ?? 1}, ${opts.simScenario ?? null},
              ${simulated}, ${opts.buyerChatId ?? null}, ${now}, ${now})`;
    if (status === "searching") {
      await insertCandidates(tx, {
        requestId: id,
        buyerOrgId: body.buyerOrgId,
        parsed: parsed.parsed,
        location,
        now,
      });
    }
    await tx`
      insert into kpi_events (request_id, kind, ts, basis)
      values (${id}, 'created', ${now}, ${basis}), (${id}, 'parsed', ${new Date()}, ${basis})`;
  });
  return { ok: true, id, status };
}
