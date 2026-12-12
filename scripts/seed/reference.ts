import { buildCatalog } from "@purza/core";
import { CLUSTERS } from "../../apps/web/mocks/fixtures";
import type { Tx } from "./db";

/** Rough rectangular outlines around each cluster centroid: for the map, not legal boundaries. */
const HALF_SPAN: Record<string, [lat: number, lon: number]> = {
  hingna_midc: [0.025, 0.03],
  butibori_midc: [0.02, 0.025],
  mihan_sez: [0.02, 0.025],
};

export async function seedClusters(sql: Tx) {
  const rows = CLUSTERS.map((c) => {
    const [dLat, dLon] = HALF_SPAN[c.id] ?? [0.02, 0.02];
    const { lat, lon } = c.centroid;
    const ring = [
      [lon - dLon, lat - dLat],
      [lon + dLon, lat - dLat],
      [lon + dLon, lat + dLat],
      [lon - dLon, lat + dLat],
      [lon - dLon, lat - dLat],
    ];
    return {
      id: c.id,
      name: c.name,
      lat,
      lon,
      wkt: `POLYGON((${ring.map(([x, y]) => `${x} ${y}`).join(", ")}))`,
    };
  });
  await sql`
    insert into clusters (id, name, centroid, polygon)
    select r.id, r.name,
           st_setsrid(st_makepoint(r.lon, r.lat), 4326)::geography,
           st_geogfromtext('SRID=4326;' || r.wkt)
    from jsonb_to_recordset(${sql.json(rows)}) as r(id text, name text, lat float8, lon float8, wkt text)
    on conflict (id) do update set name = excluded.name, centroid = excluded.centroid, polygon = excluded.polygon`;
  return rows.length;
}

export async function seedCatalog(sql: Tx) {
  const { parts, aliases, xrefs } = buildCatalog();
  await sql`
    insert into parts (id, family, designation, label, dims, attrs)
    select r.id, r.family::part_family, r.designation, r.label, r.dims, r.attrs
    from jsonb_to_recordset(${sql.json(parts)}) as r(id text, family text, designation text, label text, dims jsonb, attrs jsonb)
    on conflict (id) do update set family = excluded.family, designation = excluded.designation,
      label = excluded.label, dims = excluded.dims, attrs = excluded.attrs`;
  await sql`
    insert into part_aliases (part_id, alias, brand, source)
    select r."partId", r.alias, r.brand, 'seed'
    from jsonb_to_recordset(${sql.json(aliases)}) as r("partId" text, alias text, brand text)
    on conflict (alias_norm) do update set part_id = excluded.part_id, alias = excluded.alias, brand = excluded.brand`;
  await sql`
    insert into part_xref (part_id, equiv_part_id, tier, note)
    select r."partId", r."equivPartId", r.tier::equiv_tier, r.note
    from jsonb_to_recordset(${sql.json(xrefs)}) as r("partId" text, "equivPartId" text, tier text, note text)
    on conflict (part_id, equiv_part_id) do update set tier = excluded.tier, note = excluded.note`;
  return { parts: parts.length, aliases: aliases.length, xrefs: xrefs.length };
}
