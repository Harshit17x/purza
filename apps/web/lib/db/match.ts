import type { FuzzyLookup, OrgFacts } from "@purza/core";
import type { PartFamily } from "@purza/shared";
import type { Db, Sql } from "./client";

/** Everything the scorer needs about every possible supplier, for one request. */
export async function loadOrgFacts(
  sql: Db,
  q: { buyerOrgId: string; family: PartFamily; partId?: string },
): Promise<OrgFacts[]> {
  const partId = q.partId ?? null;
  const [orgs, stock, fleet, replies, supplied, exposure] = await Promise.all([
    sql`
      select id, type, area_label, cluster_id, st_y(geo::geometry) as lat, st_x(geo::geometry) as lon,
             families::text[] as families
      from orgs where id <> ${q.buyerOrgId} and type <> 'runner'
        -- A real buyer is never matched with demo shops; demo buyers see the demo world.
        and (not is_demo or coalesce((select b.is_demo from orgs b where b.id = ${q.buyerOrgId}), true))`,
    // Published stock of the part itself, or of a part that can stand in for it.
    sql`
      select i.org_id, i.source, i.confidence, i.confirmed_at, p.designation as part_label,
             case when i.part_id = ${partId} then 'exact' else x.tier::text end as tier
      from inventory i
      join parts p on p.id = i.part_id
      left join part_xref x on x.part_id = ${partId} and x.equiv_part_id = i.part_id
      where i.published and ${partId}::text is not null
        and (i.part_id = ${partId} or x.equiv_part_id is not null)
        and (i.qty is null or i.qty > 0)`,
    sql`
      select m.org_id, mm.make || ' ' || mm.model as model, m.count as machines, mp.qty_per_machine
      from machines m
      join machine_models mm on mm.id = m.model_id
      join machine_model_parts mp on mp.model_id = m.model_id
      where mp.part_id = ${partId}`,
    sql`
      select c.org_id, count(*)::int as asked,
             count(*) filter (where c.reply in ('have', 'price'))::int as had
      from request_candidates c join requests r on r.id = c.request_id
      where r.family = ${q.family} and c.reply is not null
      group by c.org_id`,
    sql`
      select o.org_id, count(*)::int as n
      from offers o join fulfilments f on f.offer_id = o.id
      where o.part_id = ${partId} and f.status = 'delivered'
      group by o.org_id`,
    // Top-3 slots in the last 24 h (fairness).
    sql`
      select org_id, count(*)::int as n from (
        select c.org_id, rank() over (partition by c.request_id order by c.p_has desc) as pos
        from request_candidates c join requests r on r.id = c.request_id
        where r.created_at > now() - interval '24 hours'
      ) t where pos <= 3 group by org_id`,
  ]);

  const group = <R extends { org_id: string }>(rows: readonly R[]) => {
    const m = new Map<string, R[]>();
    for (const r of rows) m.set(r.org_id, [...(m.get(r.org_id) ?? []), r]);
    return m;
  };
  const stockBy = group(
    stock as never as {
      org_id: string;
      source: string;
      confidence: number;
      confirmed_at: Date;
      part_label: string;
      tier: string;
    }[],
  );
  const fleetBy = group(
    fleet as never as {
      org_id: string;
      model: string;
      machines: number;
      qty_per_machine: number;
    }[],
  );
  const repliesBy = new Map(replies.map((r) => [r.org_id as string, r]));
  const suppliedBy = new Map(supplied.map((r) => [r.org_id as string, r.n as number]));
  const exposureBy = new Map(exposure.map((r) => [r.org_id as string, r.n as number]));

  return orgs.map((o) => ({
    orgId: o.id,
    type: o.type,
    areaLabel: o.area_label,
    clusterId: o.cluster_id,
    lat: o.lat,
    lon: o.lon,
    families: o.families,
    stock: (stockBy.get(o.id) ?? []).map((s) => ({
      partLabel: s.part_label,
      tier: s.tier as OrgFacts["stock"][number]["tier"],
      source: s.source as OrgFacts["stock"][number]["source"],
      confidence: s.confidence,
      confirmedAt: s.confirmed_at,
    })),
    fleet: (fleetBy.get(o.id) ?? []).map((f) => ({
      model: f.model,
      machines: f.machines,
      qtyPerMachine: f.qty_per_machine,
    })),
    replies: { asked: repliesBy.get(o.id)?.asked ?? 0, had: repliesBy.get(o.id)?.had ?? 0 },
    suppliedBefore: suppliedBy.get(o.id) ?? 0,
    recentTopSlots: exposureBy.get(o.id) ?? 0,
  }));
}

/** Trigram tier of matchCanonical: closest alias of the same family by pg_trgm similarity. */
export const trigramLookup =
  (sql: Sql): FuzzyLookup =>
  async (designation, family) => {
    const key = designation.replace(/[^A-Za-z0-9]/g, "").toUpperCase();
    if (key.length < 3) return null;
    const [row] = await sql`
      select a.part_id, similarity(a.alias_norm, ${key})::float8 as sim
      from part_aliases a join parts p on p.id = a.part_id
      where p.family = ${family} and a.alias_norm % ${key}
      order by sim desc, a.part_id limit 1`;
    return row ? { partId: row.part_id, similarity: row.sim, via: "trigram" } : null;
  };
