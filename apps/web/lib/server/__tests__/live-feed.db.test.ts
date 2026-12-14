import { afterAll, describe, expect, it } from "vitest";
import { getSql } from "@/lib/db/client";
import { createRequest } from "@/lib/db/create-request";
import { intakeDeps } from "../engine";
import { liveFeed } from "../live-feed";
import { startRequest } from "../loop";

const sql = getSql();
const made: string[] = [];

afterAll(async () => {
  if (made.length) await sql`delete from requests where id in ${sql(made)}`;
  await sql.end();
});

describe("live feed (DB)", () => {
  it("shows both sides of a demo request with shops labelled, never a private one", async () => {
    const r = await createRequest(
      sql,
      { buyerOrgId: "org_demo_01", raw: { kind: "text", text: "SKF 6205 2rs bearing 2 pcs" } },
      intakeDeps(sql),
    );
    if (!r.ok) throw new Error(r.message);
    made.push(r.id);
    await startRequest(sql, r.id, r.status);

    const feed = await liveFeed(sql, r.id);
    expect(feed.state?.request.id).toBe(r.id);
    expect(feed.messages[0]).toMatchObject({
      side: "buyer",
      dir: "in",
      body: "SKF 6205 2rs bearing 2 pcs",
    });
    expect(feed.shops.length).toBeGreaterThan(0);
    expect(feed.shops[0]!.label).toBe("Shop A");
    const shopMsgs = feed.messages.filter((m) => m.side === "shop");
    expect(shopMsgs.length).toBeGreaterThan(0);
    expect(shopMsgs.every((m) => /^Shop [A-Z]+$/.test(m.shop ?? ""))).toBe(true);
    expect(feed.recent.some((x) => x.id === r.id)).toBe(true);

    await sql`update requests set is_demo = false where id = ${r.id}`;
    const hidden = await liveFeed(sql, r.id);
    expect(hidden).toMatchObject({ state: null, messages: [], shops: [] });
    expect(hidden.recent.some((x) => x.id === r.id)).toBe(false);
  });
});
