import type { Db } from "@/lib/db/client";
import { apiError } from "./http";

/**
 * The public HTTP API has no login yet, so it is a sandbox:
 * - it may READ fictional requests that no chat is attached to (simulation runs and the seeded
 *   fixtures);
 * - it may CHANGE or advance only simulation runs (requests with a sim_scenario). Their messages
 *   always go to the simulator, never to a real chat. Seeded fixtures can have a linked shop among
 *   their candidates, so they stay read-only.
 * Requests made in a chat, and linked shops, are reached through the channel webhooks, which
 * authenticate the sender.
 */

/** SQL condition on a `requests` row aliased `r`. Keep in sync with listRequests. */
const READABLE = "(r.sim_scenario is not null or (r.is_demo and r.buyer_chat_id is null))";

export async function isSandboxRequest(sql: Db, requestId: string): Promise<boolean> {
  const [r] = await sql`
    select 1 from requests r where r.id = ${requestId} and ${sql.unsafe(READABLE)}`;
  return Boolean(r);
}

export async function isSimRun(sql: Db, requestId: string): Promise<boolean> {
  const [r] =
    await sql`select 1 from requests where id = ${requestId} and sim_scenario is not null`;
  return Boolean(r);
}

export async function isSimRunOffer(sql: Db, offerId: string): Promise<boolean> {
  const [r] = await sql`
    select 1 from offers f join requests r on r.id = f.request_id
    where f.id = ${offerId} and r.sim_scenario is not null`;
  return Boolean(r);
}

/** Fictional shops only: a shop linked to a real chat imports stock from that chat. */
export async function isSimOrg(sql: Db, orgId: string): Promise<boolean> {
  const [r] = await sql`select 1 from orgs where id = ${orgId} and contact_via = 'sim'`;
  return Boolean(r);
}

export async function isSimIngest(sql: Db, ingestId: string): Promise<boolean> {
  const [r] = await sql`
    select 1 from ingests i join orgs o on o.id = i.org_id
    where i.id = ${ingestId} and o.contact_via = 'sim'`;
  return Boolean(r);
}

// ─── New simulation runs: a per-caller limit plus a global ceiling ─────────────

const PER_CALLER = 6;
const GLOBAL = 60;
const WINDOW_MS = 60_000;
const recent = new Map<string, number[]>();

/** The caller's address as the platform reports it (Vercel sets x-forwarded-for). */
function caller(request: Request): string {
  const fwd = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return fwd || request.headers.get("x-real-ip") || "unknown";
}

/**
 * The per-caller count lives in memory, so it holds per server instance; the global ceiling in
 * the database protects storage and the live feed across instances.
 */
export async function simRunsAvailable(sql: Db, request: Request): Promise<boolean> {
  const now = Date.now();
  const key = caller(request);
  const mine = (recent.get(key) ?? []).filter((t) => now - t < WINDOW_MS);
  if (mine.length >= PER_CALLER) {
    recent.set(key, mine);
    return false;
  }
  const [r] = await sql`
    select count(*)::int as n from requests
    where sim_scenario is not null and created_at > now() - interval '1 minute'`;
  if ((r?.n ?? 0) >= GLOBAL) return false;
  mine.push(now);
  recent.set(key, mine);
  if (recent.size > 5000) recent.clear(); // bounded memory on a long-lived instance
  return true;
}

export const notSimulated = (what: string) =>
  apiError(404, "not_found", `No sandbox ${what} with that id`);

export const tooManyRuns = () =>
  apiError(429, "rate_limited", "Too many simulation runs. Try again in a minute.");
