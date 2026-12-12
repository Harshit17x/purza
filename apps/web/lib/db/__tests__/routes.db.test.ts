import { afterAll, describe, expect, it } from "vitest";
import { ApiError, OrgsResponse } from "@purza/shared";
import { ORGS, REQUEST_STATES } from "../../../mocks/fixtures";
import { GET as getOrgs } from "../../../app/api/orgs/route";
import { GET as getRequest } from "../../../app/api/requests/[id]/route";
import { getSql } from "../client";

afterAll(() => getSql().end());

/** Same instant, same string: "…:00Z" and "…:00.000Z" are both valid ISO UTC. */
const ISO = /^\d{4}-\d{2}-\d{2}T[\d:.]+Z$/;
const sameInstants = (v: unknown): unknown =>
  typeof v === "string" && ISO.test(v)
    ? new Date(v).toISOString()
    : Array.isArray(v)
      ? v.map(sameInstants)
      : v && typeof v === "object"
        ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, sameInstants(x)]))
        : v;

const ctx = (id: string) =>
  ({ params: Promise.resolve({ id }) }) as RouteContext<"/api/requests/[id]">;

describe("GET /api/requests/:id (DB)", () => {
  it.each(REQUEST_STATES.map((s) => [s.request.status, s] as const))(
    "returns the seeded %s request exactly as the mock fixture",
    async (_, expected) => {
      const res = await getRequest(new Request("http://x/api/requests"), ctx(expected.request.id));
      expect(res.status).toBe(200);
      expect(sameInstants(await res.json())).toEqual(sameInstants(expected));
    },
  );

  it("404s with an ApiError", async () => {
    const res = await getRequest(new Request("http://x"), ctx("nope"));
    expect(res.status).toBe(404);
    expect(ApiError.parse(await res.json()).error.code).toBe("not_found");
  });
});

describe("GET /api/orgs (DB)", () => {
  it("returns the masked directory, identical to the mock fixture", async () => {
    const res = await getOrgs(new Request("http://x/api/orgs"));
    const body = OrgsResponse.parse(await res.json());
    expect(body.clusters).toHaveLength(3);
    expect(body.orgs).toEqual(ORGS);
  });

  it("filters by cluster and validates the query", async () => {
    const body = OrgsResponse.parse(
      await (await getOrgs(new Request("http://x/api/orgs?cluster=butibori_midc"))).json(),
    );
    expect(body.orgs.length).toBeGreaterThan(0);
    expect(body.orgs.every((o) => o.clusterId === "butibori_midc")).toBe(true);
    const bad = await getOrgs(new Request("http://x/api/orgs?cluster=Not-A-Slug"));
    expect(bad.status).toBe(400);
  });
});
