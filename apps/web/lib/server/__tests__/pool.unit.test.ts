import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { beginRequest, endRequest, getSql, resetSql } from "@/lib/db/client";

// postgres() connects lazily, so no database is needed here.
beforeAll(() => {
  process.env.DB_POOLER = "1";
  process.env.SUPABASE_DB_URL = "postgresql://u:p@127.0.0.1:1/none";
});
afterAll(async () => {
  await resetSql();
  delete process.env.DB_POOLER;
  delete process.env.SUPABASE_DB_URL;
});

describe("serverless pool", () => {
  it("starts a request after a pause on a fresh pool, but never under a request in flight", () => {
    const t = 1_000_000;
    beginRequest(t);
    const first = getSql();
    beginRequest(t + 5000); // concurrent: keeps the pool
    expect(getSql()).toBe(first);
    endRequest(t + 5100);
    endRequest(t + 5200);
    beginRequest(t + 5500); // back-to-back: keeps the pool
    expect(getSql()).toBe(first);
    endRequest(t + 5600);
    beginRequest(t + 9000); // after a pause: fresh pool
    expect(getSql()).not.toBe(first);
    endRequest(t + 9100);
  });
});
