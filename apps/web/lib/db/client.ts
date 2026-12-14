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

export function getSql(): Sql {
  if (globalForDb.purzaSql) return globalForDb.purzaSql;
  const url =
    process.env.SUPABASE_DB_URL ||
    (process.env.NODE_ENV === "production" ? undefined : LOCAL_DB_URL);
  if (!url) throw new Error("SUPABASE_DB_URL is not set");
  // Supabase's transaction pooler (port 6543, the one to use from Vercel functions) has no prepared
  // statements. Serverless functions are frozen between requests, so pooled connections are kept
  // short-lived: a socket that went stale while frozen is dropped instead of reused.
  const pooled = /:6543\//.test(url) || process.env.DB_POOLER === "1";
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

/** Drops the pool after a dead connection, so the next query opens a fresh one. */
export async function resetSql(): Promise<void> {
  const old = globalForDb.purzaSql;
  globalForDb.purzaSql = undefined;
  await old?.end({ timeout: 1 }).catch(() => {});
}

const DEAD = new Set([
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
