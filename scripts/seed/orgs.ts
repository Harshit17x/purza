import { ORGS, revealedFor } from "../../apps/web/mocks/fixtures";
import type { Tx } from "./db";

/**
 * The 40 demo orgs, from the same fixture the mocks use, so mock mode and DB mode show one world.
 * All are is_demo = true. Their coordinates are already area-level, so geo_approx = geo.
 */
export async function seedOrgs(sql: Tx) {
  const rows = ORGS.map((o) => {
    const r = revealedFor(o.id);
    return {
      id: o.id,
      type: o.type,
      name: r.name,
      address_label: r.addressLabel,
      area_label: o.areaLabel,
      cluster_id: o.clusterId,
      lat: o.approxLat,
      lon: o.approxLon,
      gstin_valid: o.trust.gstVerified,
      contact_via: r.contactVia,
      families: `{${o.families.join(",")}}`,
      trust_score: o.trust.score,
      fills: o.trust.fills,
    };
  });
  await sql`
    insert into orgs (id, type, name, address_label, area_label, cluster_id, geo, geo_approx,
                      gstin_valid, contact_via, families, trust_score, fills, is_demo)
    select r.id, r.type::org_type, r.name, r.address_label, r.area_label, r.cluster_id,
           st_setsrid(st_makepoint(r.lon, r.lat), 4326)::geography,
           st_setsrid(st_makepoint(r.lon, r.lat), 4326)::geography,
           r.gstin_valid, r.contact_via::contact_channel, r.families::part_family[], r.trust_score, r.fills, true
    from jsonb_to_recordset(${sql.json(rows)}) as r(
      id text, type text, name text, address_label text, area_label text, cluster_id text,
      lat float8, lon float8, gstin_valid boolean, contact_via text, families text, trust_score float8, fills int)
    on conflict (id) do update set type = excluded.type, name = excluded.name,
      address_label = excluded.address_label, area_label = excluded.area_label,
      cluster_id = excluded.cluster_id, geo = excluded.geo, geo_approx = excluded.geo_approx,
      gstin_valid = excluded.gstin_valid, contact_via = excluded.contact_via, families = excluded.families,
      trust_score = excluded.trust_score, fills = excluded.fills, is_demo = true, updated_at = now()`;
  return rows.length;
}
