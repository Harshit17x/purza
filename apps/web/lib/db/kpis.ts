import { computeKpis, WINDOW_MS } from "@purza/core";
import type { KpiSnapshot, KpiWindow } from "@purza/shared";
import type { Db } from "./client";

/** GET /api/kpis: loads raw timestamps for the window and lets core compute the numbers. */
export async function loadKpis(db: Db, window: KpiWindow, now = new Date()): Promise<KpiSnapshot> {
  const ms = WINDOW_MS[window];
  const from = ms === null ? new Date(0) : new Date(now.getTime() - ms);
  const [reqRows, candRows, stockRows] = await Promise.all([
    db`
      select r.id, r.clock_speed,
             max(k.ts) filter (where k.kind = 'created') as created,
             max(k.basis) filter (where k.kind = 'created') as basis,
             max(k.ts) filter (where k.kind = 'first_ping') as first_ping,
             max(k.ts) filter (where k.kind = 'first_confirm') as first_confirm,
             max(k.ts) filter (where k.kind = 'accepted') as accepted,
             max(k.ts) filter (where k.kind = 'delivered') as delivered
      from requests r join kpi_events k on k.request_id = r.id
      where r.created_at >= ${from} and r.created_at <= ${now}
      group by r.id, r.clock_speed`,
    db`
      select c.request_id, c.pinged_at, c.replied_at
      from request_candidates c join requests r on r.id = c.request_id
      where c.pinged_at is not null and r.created_at >= ${from} and r.created_at <= ${now}`,
    db`
      select extract(epoch from (${now}::timestamptz - confirmed_at)) / 86400 as age
      from inventory i join orgs o on o.id=i.org_id where published and (qty is null or qty > 0)
      and o.is_demo = (not exists(select 1 from requests r join kpi_events k on k.request_id=r.id
        where k.kind='created' and k.basis='measured' and r.created_at between ${from} and ${now}))`,
  ]);
  return computeKpis({
    window,
    now,
    requests: reqRows
      .filter((r) => r.created)
      .map((r) => ({
        id: r.id,
        createdAt: r.created,
        basis: r.basis === "simulated" ? "simulated" : "measured",
        clockSpeed: r.clock_speed,
        firstPing: r.first_ping ?? undefined,
        firstConfirm: r.first_confirm ?? undefined,
        accepted: r.accepted ?? undefined,
        delivered: r.delivered ?? undefined,
      })),
    candidates: candRows.map((c) => ({
      requestId: c.request_id,
      pingedAt: c.pinged_at,
      repliedAt: c.replied_at ?? undefined,
    })),
    stockAgesDays: stockRows.map((s) => Number(s.age)),
  });
}
