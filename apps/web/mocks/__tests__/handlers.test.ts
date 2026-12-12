import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import {
  ApiError,
  CHANNELS,
  IngestCommitResult,
  IngestPreview,
  KpiSnapshot,
  ListRequestsResponse,
  OrgsResponse,
  type PurzaEvent,
  RequestState,
  SimRunResponse,
} from "@purza/shared";
import { HINGNA_OFFERS, INGEST_TEXT_INPUT } from "../fixtures";
import { server } from "../node";
import { mockStream } from "../stream";

const BASE = "http://localhost:3000";
const get = (path: string) => fetch(`${BASE}${path}`);
const post = (path: string, body?: unknown) =>
  fetch(`${BASE}${path}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });

async function expectError(res: Response, status: number, code: string) {
  expect(res.status).toBe(status);
  expect(ApiError.parse(await res.json()).error.code).toBe(code);
}

beforeAll(() => server.listen({ onUnhandledFrame: "error" }));
afterAll(() => server.close());
beforeEach(() => {
  vi.useFakeTimers({
    toFake: ["setTimeout", "clearTimeout", "Date"],
    now: Date.parse("2026-12-20T10:00:00Z"),
  });
  mockStream.reset();
});
afterEach(() => {
  mockStream.reset();
  vi.useRealTimers();
});

describe("requests", () => {
  it("GET /api/requests lists newest first, filters by status, validates the query", async () => {
    const all = ListRequestsResponse.parse(await (await get("/api/requests")).json());
    expect(all.requests).toHaveLength(8);
    const times = all.requests.map((r) => Date.parse(r.createdAt));
    expect(times).toEqual([...times].sort((a, b) => b - a));
    const failed = ListRequestsResponse.parse(
      await (await get("/api/requests?status=failed")).json(),
    );
    expect(failed.requests.map((r) => r.status)).toEqual(["failed"]);
    await expectError(await get("/api/requests?limit=0"), 400, "validation");
  });

  it("GET /api/requests/:id returns RequestState or 404", async () => {
    const res = await get("/api/requests/req_hingna_001");
    expect(RequestState.parse(await res.json()).offers).toHaveLength(4);
    await expectError(await get("/api/requests/nope"), 404, "not_found");
  });

  it("POST /api/requests (JSON) creates a request and streams it", async () => {
    const seen: PurzaEvent[] = [];
    mockStream.subscribe(CHANNELS.controlRoom, (e) => seen.push(e));
    const res = await post("/api/requests", {
      buyerOrgId: "org_demo_01",
      raw: { kind: "text", text: "6205 2rs chahiye" },
    });
    expect(res.status).toBe(201);
    const created = RequestState.parse(await res.json());
    expect(created.request.status).toBe("parsing");
    expect(created.request.raw.text).toBe("6205 2rs chahiye");
    vi.advanceTimersByTime(20_000);
    const now = RequestState.parse(await (await get(`/api/requests/${created.request.id}`)).json());
    expect(now.request.status).toBe("offers");
    expect(seen.some((e) => e.type === "offer.created" && e.requestId === created.request.id)).toBe(
      true,
    );
    await expectError(
      await post("/api/requests", { buyerOrgId: "x", raw: { kind: "photo" } }),
      400,
      "validation",
    );
  });

  it("POST /api/requests (multipart) stores the upload as a media URL", async () => {
    const form = new FormData();
    form.set("meta", JSON.stringify({ buyerOrgId: "org_demo_01", kind: "photo", text: "ye wala" }));
    form.set("file", new Blob([new Uint8Array([1, 2, 3])], { type: "image/jpeg" }), "bearing.jpg");
    const res = await fetch(`${BASE}/api/requests`, { method: "POST", body: form });
    expect(res.status).toBe(201);
    const raw = RequestState.parse(await res.json()).request.raw;
    expect(raw.kind).toBe("photo");
    expect(raw.mediaUrl).toMatch(/^https:\/\/media\.purza\.test\/mock\/upload_\d+\.jpg$/);
  });

  it("POST /api/requests/:id/answer moves needs_info to searching; stale or wrong state is 409", async () => {
    await expectError(
      await post("/api/requests/req_photo_006/answer", { questionId: "q_old", answer: "1" }),
      409,
      "conflict",
    );
    const res = await post("/api/requests/req_photo_006/answer", {
      questionId: "q_bore_006",
      answer: "1",
    });
    const s = RequestState.parse(await res.json());
    expect(s.request.status).toBe("searching");
    expect(s.request.missingQuestions).toEqual([]);
    await expectError(
      await post("/api/requests/req_photo_006/answer", { questionId: "q_bore_006", answer: "1" }),
      409,
      "conflict",
    );
    await expectError(
      await post("/api/requests/req_photo_006/answer", { answer: "1" }),
      400,
      "validation",
    );
  });
});

describe("offers", () => {
  it("POST /api/offers/:id/accept reveals identity, releases the rest, then plays the rider to done", async () => {
    const best = HINGNA_OFFERS[0]!;
    const res = await post(`/api/offers/${best.id}/accept`, { mode: "rider" });
    const s = RequestState.parse(await res.json());
    const accepted = s.offers.find((o) => o.id === best.id)!;
    expect(accepted.status).toBe("accepted");
    expect(accepted.orgRevealed?.name).toMatch(/^Demo /);
    expect(s.offers.filter((o) => o.id !== best.id).every((o) => o.status === "released")).toBe(
      true,
    );
    await expectError(await post(`/api/offers/${best.id}/accept`, {}), 409, "conflict");
    vi.advanceTimersByTime(40_000);
    const done = RequestState.parse(await (await get("/api/requests/req_hingna_001")).json());
    expect(done.request.status).toBe("done");
    expect(done.fulfilment?.track).toHaveLength(20);
  });

  it("defaults mode to pickup and 404s unknown offers", async () => {
    const res = await post(`/api/offers/${HINGNA_OFFERS[1]!.id}/accept`);
    expect(RequestState.parse(await res.json()).request.status).toBe("accepted");
    vi.advanceTimersByTime(20_000);
    const s = RequestState.parse(await (await get("/api/requests/req_hingna_001")).json());
    expect(s.fulfilment?.mode).toBe("pickup");
    expect(s.fulfilment?.track).toBeUndefined();
    await expectError(await post("/api/offers/nope/accept", {}), 404, "not_found");
  });
});

describe("inventory", () => {
  it("text ingest → preview → commit", async () => {
    const preview = IngestPreview.parse(
      await (
        await post("/api/inventory/ingest", {
          kind: "text",
          orgId: "org_demo_02",
          text: INGEST_TEXT_INPUT,
        })
      ).json(),
    );
    expect(preview.rows).toHaveLength(2);
    const res = await post("/api/inventory/commit", {
      ingestId: preview.ingestId,
      rows: [
        { rowId: "r1", accept: true },
        { rowId: "r2", accept: false },
      ],
    });
    expect(IngestCommitResult.parse(await res.json())).toEqual({ committed: 1, skipped: 1 });
    await expectError(
      await post("/api/inventory/commit", { ingestId: preview.ingestId, rows: [] }),
      404,
      "not_found",
    );
  });

  it("photo ingest flags low-confidence rows; unknown rows are rejected", async () => {
    const form = new FormData();
    form.set("kind", "photo");
    form.set("orgId", "org_demo_23");
    form.set("file", new Blob([new Uint8Array([0])], { type: "image/jpeg" }), "register.jpg");
    const preview = IngestPreview.parse(
      await (await fetch(`${BASE}/api/inventory/ingest`, { method: "POST", body: form })).json(),
    );
    expect(preview.rows.filter((r) => r.needsReview).length).toBeGreaterThan(0);
    await expectError(
      await post("/api/inventory/commit", {
        ingestId: preview.ingestId,
        rows: [{ rowId: "zz", accept: true }],
      }),
      400,
      "validation",
    );
  });
});

describe("directory, KPIs, sim, webhook", () => {
  it("GET /api/orgs filters by cluster", async () => {
    const all = OrgsResponse.parse(await (await get("/api/orgs")).json());
    expect(all.orgs).toHaveLength(40);
    const mihan = OrgsResponse.parse(await (await get("/api/orgs?cluster=mihan_sez")).json());
    expect(mihan.orgs.length).toBeGreaterThan(0);
    expect(mihan.orgs.every((o) => o.clusterId === "mihan_sez")).toBe(true);
  });

  it("GET /api/kpis echoes the window and rejects unknown ones", async () => {
    expect(KpiSnapshot.parse(await (await get("/api/kpis?window=7d")).json()).window).toBe("7d");
    await expectError(await get("/api/kpis?window=year"), 400, "validation");
  });

  it("POST /api/sim/run starts hingna-bearing; other scenarios 404 in mocks", async () => {
    const res = await post("/api/sim/run", { scenario: "hingna-bearing", speed: 2 });
    expect(res.status).toBe(202);
    const run = SimRunResponse.parse(await res.json());
    expect(run.durationMs).toBeLessThan(45_000);
    await expectError(
      await post("/api/sim/run", { scenario: "equivalent-only" }),
      404,
      "not_found",
    );
    await expectError(await post("/api/sim/run", { scenario: "nope" }), 400, "validation");
  });

  it("webhook verify echoes the challenge", async () => {
    const res = await get(
      "/api/whatsapp/webhook?hub.mode=subscribe&hub.challenge=42&hub.verify_token=x",
    );
    expect(await res.text()).toBe("42");
  });
});

describe("per-route live switch", () => {
  it("parses NEXT_PUBLIC_LIVE_ROUTES", async () => {
    const { isLive } = await import("../handlers");
    expect(isLive("orgs", "orgs, requests.get")).toBe(true);
    expect(isLive("requests.get", "orgs")).toBe(false);
    expect(isLive("orgs", undefined)).toBe(false);
    expect(isLive("requests.create", "requests.get,requests.create")).toBe(true);
  });
});
