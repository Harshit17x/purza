import type { RequestState } from "@purza/shared";
import type { Sql } from "@/lib/db/client";
import { getRequestState } from "@/lib/db/requests";
import { tick } from "./loop";

/**
 * The public feed behind /live: one demo request with both sides of its chat. Shops appear as
 * "Shop A, B, …" in the order Purza asked them; handover codes and phone numbers are blanked.
 * Only demo requests are ever served — a real buyer's chat is private.
 */

export interface LiveShop {
  label: string;
  orgId: string;
  distanceM: number;
  ring: 1 | 2 | 3;
  pingedAt: string | null;
  repliedAt: string | null;
  reply: string | null;
}

export interface LiveMessage {
  id: number;
  side: "buyer" | "shop";
  /** "in" = sent to Purza, "out" = sent by Purza. */
  dir: "in" | "out";
  shop: string | null;
  body: string;
  at: string;
}

export interface LiveFeed {
  speed?: number;
  scenario?: string | null;
  failure?: string | null;
  firstConfirm?: string | null;
  state: RequestState | null;
  messages: LiveMessage[];
  shops: LiveShop[];
  recent: { id: string; createdAt: string; status: string; text: string }[];
}

export function maskBody(body: string): string {
  return body
    .replace(/(?<!\d)\d{6}(?!\d)/g, "••••••")
    .replace(/\+?\d[\d\s-]{8,}\d/g, (m) => (m.replace(/\D/g, "").length >= 10 ? "••••• •••••" : m));
}

const label = (i: number) =>
  `Shop ${i < 26 ? String.fromCharCode(65 + i) : String.fromCharCode(65 + Math.floor(i / 26) - 1) + String.fromCharCode(65 + (i % 26))}`;

export async function liveFeed(
  sql: Sql,
  requestId: string | null,
  now = new Date(),
): Promise<LiveFeed> {
  const recentRows = await sql`
    select r.id, r.created_at, r.status::text as status,
           coalesce(r.raw->>'text', r.raw->>'transcript', '(' || (r.raw->>'kind') || ')') as text
    from requests r
    where r.is_demo and r.created_at <= ${now}
    order by r.created_at desc limit 8`;
  const recent = recentRows.map((r) => ({
    id: r.id as string,
    createdAt: (r.created_at as Date).toISOString(),
    status: r.status as string,
    text: maskBody(String(r.text ?? "")).slice(0, 80),
  }));

  const id = requestId ?? recent[0]?.id ?? null;
  if (!id) return { state: null, messages: [], shops: [], recent };
  const [own] = await sql`select is_demo,clock_speed,sim_scenario from requests where id = ${id}`;
  if (!own?.is_demo) return { state: null, messages: [], shops: [], recent };

  await tick(sql, now, id);
  const [timing] =
    await sql`select fail_reason,(select ts from kpi_events where request_id=${id} and kind='first_confirm') as confirmed from requests where id=${id}`;
  const [state, msgRows, candRows] = await Promise.all([
    getRequestState(sql, id),
    sql`select id, org_id, direction, body, created_at from messages where request_id = ${id} order by id`,
    sql`select org_id, distance_m, ring, pinged_at, replied_at, reply::text as reply
        from request_candidates where request_id = ${id} and pinged_at is not null
        order by pinged_at, distance_m, org_id`,
  ]);
  const labels = new Map<string, string>();
  const shops: LiveShop[] = candRows.map((c, i) => {
    labels.set(c.org_id, label(i));
    return {
      label: label(i),
      orgId: c.org_id,
      distanceM: c.distance_m,
      ring: c.ring,
      pingedAt: c.pinged_at?.toISOString() ?? null,
      repliedAt: c.replied_at?.toISOString() ?? null,
      reply: c.reply ?? null,
    };
  });
  const messages: LiveMessage[] = msgRows.map((m) => ({
    id: Number(m.id),
    side: m.org_id ? "shop" : "buyer",
    dir: m.direction === "in" ? "in" : "out",
    shop: m.org_id ? (labels.get(m.org_id) ?? "Shop") : null,
    body: maskBody(m.body),
    at: (m.created_at as Date).toISOString(),
  }));
  // Requests started from the API or the simulator have no inbound chat line: show what was asked.
  const raw = state?.request.raw;
  if (state && !messages.some((m) => m.side === "buyer" && m.dir === "in")) {
    const asked =
      raw?.text ??
      (raw?.kind === "voice" ? "🎤 Voice note" : raw?.kind === "photo" ? "📷 Photo" : "");
    if (asked) {
      messages.unshift({
        id: 0,
        side: "buyer",
        dir: "in",
        shop: null,
        body: maskBody(asked),
        at: state.request.createdAt,
      });
    }
  }
  return {
    state,
    messages,
    shops,
    recent,
    speed: own.clock_speed,
    scenario: own.sim_scenario,
    failure: timing?.fail_reason,
    firstConfirm: timing?.confirmed?.toISOString() ?? null,
  };
}
