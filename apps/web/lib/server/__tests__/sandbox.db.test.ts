import { afterAll, describe, expect, it } from "vitest";
import { POST as accept } from "../../../app/api/offers/[id]/accept/route";
import { GET as getRequest } from "../../../app/api/requests/[id]/route";
import { POST as handover } from "../../../app/api/requests/[id]/handover/route";
import { getSql } from "../../db/client";

// The public HTTP API is a sandbox: it reads fictional requests and changes only simulation runs.
const sql = getSql();
const CHAT_REQUEST = "req_sandbox_chat";

afterAll(async () => {
  await sql`delete from requests where id = ${CHAT_REQUEST}`;
  await sql.end();
});

const reqCtx = (id: string) =>
  ({ params: Promise.resolve({ id }) }) as RouteContext<"/api/requests/[id]">;
const post = (body: unknown) =>
  new Request("http://x", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });

describe("HTTP sandbox (DB)", () => {
  it("leaves a seeded fixture read-only: its offers cannot be accepted over HTTP", async () => {
    const res = await accept(post({ mode: "pickup" }), {
      params: Promise.resolve({ id: "req_hingna_001_off_a" }),
    } as RouteContext<"/api/offers/[id]/accept">);
    expect(res.status).toBe(404);
    const [offer] =
      await sql`select status::text as status from offers where id = 'req_hingna_001_off_a'`;
    expect(offer?.status).toBe("open");
    expect((await getRequest(new Request("http://x"), reqCtx("req_hingna_001"))).status).toBe(200);
  });

  it("hides a request made in a chat and refuses its handover code", async () => {
    await sql`
      insert into requests (id, buyer_org_id, raw, parsed, urgency, cluster_id, geo, confidence,
                            missing_questions, status, is_demo, buyer_chat_id)
      select ${CHAT_REQUEST}, buyer_org_id, raw, parsed, urgency, cluster_id, geo, confidence,
             missing_questions, status, true, '12345'
      from requests where id = 'req_hingna_001'`;
    expect((await getRequest(new Request("http://x"), reqCtx(CHAT_REQUEST))).status).toBe(404);
    const res = await handover(post({ otp: "123456" }), {
      params: Promise.resolve({ id: CHAT_REQUEST }),
    } as RouteContext<"/api/requests/[id]/handover">);
    expect(res.status).toBe(404);
  });
});
