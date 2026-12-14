import postgres, { type TransactionSql } from "postgres";

/**
 * Server-only Postgres connection (route handlers). Reads SUPABASE_DB_URL; outside production it falls
 * back to the local `supabase db start` instance. One pool per process, reused across hot reloads.
 */
const LOCAL_DB_URL = "postgresql://postgres:postgres@127.0.0.1:54322/postgres";

export type Sql = ReturnType<typeof postgres>;
/** A connection or an open transaction: same tagged-template API. */
export type Db = Sql | TransactionSql<Record<string, never>>;

const globalForDb = globalThis as unknown as { purzaSql?: Sql };

const dbUrl = () =>
  process.env.SUPABASE_DB_URL || (process.env.NODE_ENV === "production" ? undefined : LOCAL_DB_URL);

/** Supabase's transaction pooler: what Vercel functions use. */
export const isPooled = () => /:6543\//.test(dbUrl() ?? "") || process.env.DB_POOLER === "1";

export function getSql(): Sql {
  if (globalForDb.purzaSql) return globalForDb.purzaSql;
  const url = dbUrl();
  if (!url) throw new Error("SUPABASE_DB_URL is not set");
  // Supabase's transaction pooler (port 6543, the one to use from Vercel functions) has no prepared
  // statements. Serverless functions are frozen between requests, so pooled connections are kept
  // short-lived: a socket that went stale while frozen is dropped instead of reused.
  const pooled = isPooled();
  globalForDb.purzaSql = postgres(url, {
    max: pooled ? 3 : 5,
    prepare: !pooled,
    idle_timeout: pooled ? 5 : 20,
    max_lifetime: pooled ? 60 : 30 * 60,
    connect_timeout: 10,
    onnotice: () => {},
    connection: { search_path: "public, extensions", application_name: "purza-web" },
  });
  return globalForDb.purzaSql;
}

/**
 * Request bookkeeping for serverless. A frozen function's sockets can die without an error, and the
 * next query on one waits forever. So when a request arrives after a pause (no other request in
 * flight), it starts with a fresh pool; opening a pooler connection next to the database is cheap.
 */
let active = 0;
let lastEnd = 0;
export function beginRequest(now = Date.now()): void {
  if (isPooled() && active === 0 && now - lastEnd > 1000 && globalForDb.purzaSql) void resetSql();
  active++;
}
export function endRequest(now = Date.now()): void {
  active = Math.max(0, active - 1);
  lastEnd = now;
}

/** Drops the pool after a dead connection, so the next query opens a fresh one. */
export async function resetSql(): Promise<void> {
  const old = globalForDb.purzaSql;
  globalForDb.purzaSql = undefined;
  await old?.end({ timeout: 1 }).catch(() => {});
}

const DEAD = new Set([
  "CONNECTION_STALLED",
  "CONNECTION_CLOSED",
  "CONNECTION_ENDED",
  "CONNECTION_DESTROYED",
  "CONNECT_TIMEOUT",
  "ECONNRESET",
  "EPIPE",
  "ETIMEDOUT",
]);
export const isDeadConnection = (err: unknown) =>
  DEAD.has(String((err as { code?: string } | null)?.code ?? ""));
