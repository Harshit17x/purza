import { OrgsResponse } from "@purza/shared";
import type { Sql } from "./client";

/** GET /api/orgs: the masked directory (v_orgs_masked) plus clusters. */
export async function listOrgs(sql: Sql, clusterId?: string): Promise<OrgsResponse> {
  const clusters = await sql`
    select id, name, st_y(centroid::geometry) as lat, st_x(centroid::geometry) as lon
    from clusters order by id`;
  const orgs = await sql`
    select * from v_orgs_masked
    ${clusterId ? sql`where cluster_id = ${clusterId}` : sql``}
    order by id`;
  return OrgsResponse.parse({
    clusters: clusters.map((c) => ({
      id: c.id,
      name: c.name,
      centroid: { lat: c.lat, lon: c.lon },
    })),
    orgs: orgs.map((o) => ({
      id: o.id,
      type: o.type,
      clusterId: o.cluster_id,
      areaLabel: o.area_label,
      approxLat: o.approx_lat,
      approxLon: o.approx_lon,
      families: o.families,
      trust: { score: o.trust_score, fills: o.fills, gstVerified: o.gst_verified },
      isDemo: o.is_demo,
    })),
  });
}
