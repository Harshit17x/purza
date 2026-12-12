import postgres, { type TransactionSql } from "postgres";

export const DEFAULT_DB_URL = "postgresql://postgres:postgres@127.0.0.1:54322/postgres";

export function connect(url = process.env.SUPABASE_DB_URL || DEFAULT_DB_URL) {
  return postgres(url, {
    max: 1,
    onnotice: () => {},
    connection: { search_path: "public, extensions", application_name: "purza-seed" },
  });
}

export type Sql = ReturnType<typeof connect>;
/** Transaction handle; same tagged-template API as Sql. */
export type Tx = TransactionSql<Record<string, never>>;
