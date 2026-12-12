import { afterAll, describe, expect, it } from "vitest";
import { ApiError, RequestState } from "@purza/shared";
import { POST } from "../../../app/api/requests/route";
import { getSql } from "../client";
import { trigramLookup } from "../match";

const BUYER = "org_demo_01"; // Hingna factory in the demo seed
const created: string[] = [];

afterAll(async () => {
  const sql = getSql();
  if (created.length) await sql`delete from requests where id in ${sql(created)}`;
  await sql.end();
});

const post = (body: unknown, contentType = "application/json") =>
  POST(
    new Request("http://x/api/requests", {
      method: "POST",
      headers: { "content-type": contentType },
      body: JSON.stringify(body),
    }),
  );

async function create(text: string) {
  const res = await post({ buyerOrgId: BUYER, raw: { kind: "text", text } });
  const body = await res.json();
  if (res.status === 201) created.push(body.request.id);
  return { res, body };
}

describe("POST /api/requests (DB, rules only)", () => {
  it("parses the demo message and returns ≥ 6 ranked candidates with reasons in < 3 s", async () => {
    const t0 = performance.now();
    const { res, body } = await create("SKF 6205 2rs bearing 2 pcs line band hai Hingna");
    const ms = performance.now() - t0;
    expect(res.status).toBe(201);
    const state = RequestState.parse(body);
    expect(state.request).toMatchObject({
      status: "searching",
      urgency: "line_down",
      buyerOrgId: BUYER,
      missingQuestions: [],
      parsed: {
        family: "ball_bearing",
        canonicalPartId: "part_6205_2rs",
        designation: "6205-2RS",
        qty: 2,
        brandPref: "SKF",
      },
    });
    expect(state.candidates.length).toBeGreaterThanOrEqual(6);
    expect(state.candidates.every((c) => c.reasons.length > 0)).toBe(true);
    expect(state.candidates.map((c) => c.pHas)).toEqual(
      [...state.candidates.map((c) => c.pHas)].sort((a, b) => b - a),
    );
    expect(state.candidates.some((c) => c.orgId === BUYER)).toBe(false);
    // Seeded fresh stock of 6205-2RS ranks first.
    expect(state.candidates[0]!.reasons[0]!.signal).toMatch(/stock/);
    expect(ms).toBeLessThan(3000);
  });

  it("stores a question and no candidates when the closure is unknown", async () => {
    const { res, body } = await create("6205 bearing chahiye");
    expect(res.status).toBe(201);
    expect(body.request).toMatchObject({
      status: "needs_info",
      missingQuestions: [{ id: "q_closure_6205" }],
    });
    expect(body.candidates).toEqual([]);
  });

  it("asks what part when nothing is recognisable", async () => {
    const { body } = await create("hello ji");
    expect(body.request).toMatchObject({
      status: "needs_info",
      parsed: { family: "other" },
      missingQuestions: [{ id: "q_what_part" }],
    });
  });

  it("rejects bad bodies, unknown buyers and non-JSON", async () => {
    expect(
      ApiError.parse(await (await post({ buyerOrgId: BUYER, raw: { kind: "text" } })).json()).error
        .code,
    ).toBe("validation");
    const missing = await post({ buyerOrgId: "org_nope", raw: { kind: "text", text: "6205 2rs" } });
    expect(missing.status).toBe(404);
    expect((await post({}, "text/plain")).status).toBe(400);
  });
});

describe("trigram tier", () => {
  it("finds the closest alias of the same family, and nothing across families", async () => {
    const lookup = trigramLookup(getSql());
    expect(await lookup("6205-2RSX", "ball_bearing")).toMatchObject({
      partId: "part_6205_2rs",
      via: "trigram",
    });
    expect(await lookup("6205-2RSX", "v_belt")).toBeNull();
  });
});
