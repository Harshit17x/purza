import { intake, rankCandidates, type IntakeDeps } from "@purza/core";
import type { CreateRequestBody, GeoPoint, PartRequest, RequestStatus } from "@purza/shared";
import type { Sql } from "./client";
import { loadOrgFacts } from "./match";

/**
 * POST /api/requests: parse the message, store the request and, when the part is identified,
 * its ranked candidates. One transaction; pings and events start in the orchestrator (Phase 3).
 */

export type CreateResult =
  | { ok: true; id: string; status: RequestStatus }
  | { ok: false; code: "not_found"; message: string };

const newId = () => `req_${crypto.randomUUID().replace(/-/g, "").slice(0, 20)}`;

export async function createRequest(
  sql: Sql,
  body: CreateRequestBody,
  deps: IntakeDeps,
  now = new Date(),
): Promise<CreateResult> {
  const [buyer] = await sql`
    select id, cluster_id, st_y(geo::geometry) as lat, st_x(geo::geometry) as lon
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

  const candidates =
    status === "searching"
      ? rankCandidates(
          await loadOrgFacts(sql, {
            buyerOrgId: body.buyerOrgId,
            family: parsed.parsed.family,
            ...(parsed.parsed.canonicalPartId ? { partId: parsed.parsed.canonicalPartId } : {}),
          }),
          {
            requestId: "",
            family: parsed.parsed.family,
            clusterId: location.clusterId,
            lat: location.lat,
            lon: location.lon,
            now,
          },
        )
      : [];

  const id = newId();
  const raw = parsed.transcript ? { ...body.raw, text: parsed.transcript } : body.raw;
  await sql.begin(async (tx) => {
    await tx`
      insert into requests (id, buyer_org_id, raw, parsed, canonical_part_id, urgency, downtime_cost_per_hr_paise,
                            cluster_id, geo, confidence, missing_questions, status, created_at, updated_at)
      values (${id}, ${body.buyerOrgId}, ${tx.json(raw as never)}, ${tx.json(parsed.parsed as never)},
              ${parsed.parsed.canonicalPartId ?? null}, ${urgency}, ${body.downtimeCostPerHrPaise ?? null},
              ${location.clusterId}, st_setsrid(st_makepoint(${location.lon}, ${location.lat}), 4326)::geography,
              ${parsed.confidence}, ${tx.json((parsed.question ? [parsed.question] : []) as never)}, ${status},
              ${now}, ${now})`;
    if (candidates.length) {
      const rows = candidates.map((c) => ({
        request_id: id,
        org_id: c.orgId,
        p_has: c.pHas,
        reasons: c.reasons,
        ring: c.ring,
        distance_m: c.distanceM,
      }));
      await tx`
        insert into request_candidates (request_id, org_id, p_has, reasons, ring, distance_m)
        select r.request_id, r.org_id, r.p_has, r.reasons, r.ring, r.distance_m
        from jsonb_to_recordset(${tx.json(rows as never)})
          as r(request_id text, org_id text, p_has float8, reasons jsonb, ring smallint, distance_m int)`;
    }
    await tx`
      insert into kpi_events (request_id, kind, ts) values (${id}, 'created', ${now}), (${id}, 'parsed', ${new Date()})`;
  });
  return { ok: true, id, status };
}
