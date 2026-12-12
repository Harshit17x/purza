import { http, HttpResponse, passthrough } from "msw";
import type { z } from "zod";
import {
  AcceptOfferBody,
  AnswerBody,
  type ApiError,
  type ApiErrorCode,
  CreateRequestBody,
  CreateRequestUploadMeta,
  IngestCommitBody,
  type IngestCommitResult,
  IngestKind,
  type IngestPreview,
  type KpiSnapshot,
  IngestTextBody,
  KpisQuery,
  ListRequestsQuery,
  type ListRequestsResponse,
  OrgsQuery,
  type OrgsResponse,
  type RequestState,
  SimRunBody,
  type SimRunResponse,
} from "@purza/shared";
import { CLUSTERS, INGEST_CSV, INGEST_PHOTO, INGEST_TEXT, ORGS } from "./fixtures";
import { nextId } from "./store";
import { mockStream } from "./stream";

/**
 * MSW handlers for every endpoint in docs/CONTRACT.md. Origin is wildcarded so they work in the
 * browser (service worker) and in Node (tests). Behaviour notes:
 *  - POST /api/requests always plays the hingna-bearing script (it "parses" to SKF 6205-2RS).
 *  - POST /api/offers/:id/accept stops any running script for that request and plays the fulfil phase.
 *  - Only the hingna-bearing scenario exists in mocks v1; others return 404.
 *  - Routes listed in NEXT_PUBLIC_LIVE_ROUTES (comma-separated keys from LIVE_ROUTE_KEYS) pass through
 *    to the real API, so the UI can switch to the database one route at a time.
 */

/** Routes that have a real, DB-backed handler. */
export const LIVE_ROUTE_KEYS = ["orgs", "requests.get", "requests.create"] as const;
export type LiveRouteKey = (typeof LIVE_ROUTE_KEYS)[number];

export function isLive(key: LiveRouteKey, env = process.env.NEXT_PUBLIC_LIVE_ROUTES): boolean {
  return (env ?? "")
    .split(",")
    .map((s) => s.trim())
    .includes(key);
}

/** Typed body in, plain Response out: MSW would otherwise pin each handler to one body type. */
const json = <T>(body: T, status = 200): Response => HttpResponse.json(body as never, { status });

const fail = (status: number, code: ApiErrorCode, message: string, details?: unknown) =>
  json<ApiError>({ error: { code, message, details } }, status);

const invalid = (error: z.ZodError) => fail(400, "validation", "Invalid request", error.issues);

const state = (id: string) => mockStream.db.states.get(id);
const ok = (s: RequestState, status = 200) => json<RequestState>(s, status);
const query = (request: Request) => Object.fromEntries(new URL(request.url).searchParams);

async function readJson(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    return undefined;
  }
}

const MEDIA_EXT = { voice: "ogg", photo: "jpg" } as const;

export const handlers = [
  http.get("*/api/requests", ({ request }) => {
    const q = ListRequestsQuery.safeParse(query(request));
    if (!q.success) return invalid(q.error);
    const requests = [...mockStream.db.states.values()]
      .map((s) => s.request)
      .filter((r) => !q.data.status || r.status === q.data.status)
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
      .slice(0, q.data.limit);
    return json<ListRequestsResponse>({ requests });
  }),

  http.post("*/api/requests", async ({ request }) => {
    const multipart = request.headers.get("content-type")?.includes("multipart/form-data");
    // Live create covers JSON only; uploads stay mocked until media storage lands.
    if (isLive("requests.create") && !multipart) return passthrough();
    let body: CreateRequestBody;
    if (multipart) {
      const form = await request.formData();
      let meta: unknown;
      try {
        meta = JSON.parse(String(form.get("meta") ?? ""));
      } catch {
        return fail(400, "validation", "meta must be JSON");
      }
      const m = CreateRequestUploadMeta.safeParse(meta);
      if (!m.success) return invalid(m.error);
      if (!(form.get("file") instanceof Blob)) return fail(400, "validation", "file is required");
      const { kind, text, ...rest } = m.data;
      const mediaUrl = `https://media.purza.test/mock/${nextId(mockStream.db, "upload")}.${MEDIA_EXT[kind]}`;
      body = { ...rest, raw: { kind, mediaUrl, ...(text ? { text } : {}) } };
    } else {
      const b = CreateRequestBody.safeParse(await readJson(request));
      if (!b.success) return invalid(b.error);
      body = b.data;
    }
    const run = mockStream.runScenario("hingna-bearing", {
      raw: body.raw,
      buyerOrgId: body.buyerOrgId,
      location: body.location,
    });
    return ok(state(run!.requestId!)!, 201);
  }),

  http.get("*/api/requests/:id", ({ params }) => {
    if (isLive("requests.get")) return passthrough();
    const s = state(String(params.id));
    return s ? ok(s) : fail(404, "not_found", `No request ${params.id}`);
  }),

  http.post("*/api/requests/:id/answer", async ({ params, request }) => {
    const b = AnswerBody.safeParse(await readJson(request));
    if (!b.success) return invalid(b.error);
    const s = state(String(params.id));
    if (!s) return fail(404, "not_found", `No request ${params.id}`);
    const q = s.request.missingQuestions[0];
    if (s.request.status !== "needs_info" || !q)
      return fail(409, "conflict", "Request is not waiting for an answer");
    if (q.id !== b.data.questionId)
      return fail(409, "conflict", `Stale answer: current question is ${q.id}`);
    mockStream.publish({
      type: "request.updated",
      ts: new Date().toISOString(),
      requestId: s.request.id,
      payload: { ...s.request, status: "searching", missingQuestions: [], confidence: 0.9 },
    });
    return ok(state(s.request.id)!);
  }),

  http.post("*/api/offers/:id/accept", async ({ params, request }) => {
    const raw = await readJson(request);
    const b = AcceptOfferBody.safeParse(raw ?? {});
    if (!b.success) return invalid(b.error);
    const offerId = String(params.id);
    const s = [...mockStream.db.states.values()].find((x) =>
      x.offers.some((o) => o.id === offerId),
    );
    const offer = s?.offers.find((o) => o.id === offerId);
    if (!s || !offer) return fail(404, "not_found", `No offer ${offerId}`);
    if (offer.status !== "open")
      return fail(409, "conflict", `Offer ${offerId} is already ${offer.status}`);
    mockStream.accept(s.request.id, offerId, b.data.mode);
    return ok(state(s.request.id)!);
  }),

  http.post("*/api/inventory/ingest", async ({ request }) => {
    let template: IngestPreview;
    let orgId: string;
    if (request.headers.get("content-type")?.includes("multipart/form-data")) {
      const form = await request.formData();
      const kind = IngestKind.exclude(["text"]).safeParse(form.get("kind"));
      if (!kind.success) return invalid(kind.error);
      if (!(form.get("file") instanceof Blob)) return fail(400, "validation", "file is required");
      orgId = String(form.get("orgId") ?? "");
      if (!orgId) return fail(400, "validation", "orgId is required");
      template = kind.data === "photo" ? INGEST_PHOTO : INGEST_CSV;
    } else {
      const b = IngestTextBody.safeParse(await readJson(request));
      if (!b.success) return invalid(b.error);
      orgId = b.data.orgId;
      template = INGEST_TEXT;
    }
    const preview: IngestPreview = {
      ...structuredClone(template),
      orgId,
      ingestId: nextId(mockStream.db, "ing"),
    };
    mockStream.db.ingests.set(preview.ingestId, preview);
    return json<IngestPreview>(preview);
  }),

  http.post("*/api/inventory/commit", async ({ request }) => {
    const b = IngestCommitBody.safeParse(await readJson(request));
    if (!b.success) return invalid(b.error);
    const preview = mockStream.db.ingests.get(b.data.ingestId);
    if (!preview) return fail(404, "not_found", `No ingest ${b.data.ingestId}`);
    const known = new Set(preview.rows.map((r) => r.rowId));
    const unknown = b.data.rows.filter((r) => !known.has(r.rowId)).map((r) => r.rowId);
    if (unknown.length) return fail(400, "validation", "Unknown rowId", unknown);
    const committed = b.data.rows.filter((r) => r.accept).length;
    mockStream.db.ingests.delete(b.data.ingestId);
    return json<IngestCommitResult>({ committed, skipped: preview.rows.length - committed });
  }),

  http.get("*/api/orgs", ({ request }) => {
    if (isLive("orgs")) return passthrough();
    const q = OrgsQuery.safeParse(query(request));
    if (!q.success) return invalid(q.error);
    const orgs = q.data.cluster ? ORGS.filter((o) => o.clusterId === q.data.cluster) : ORGS;
    return json<OrgsResponse>({ clusters: CLUSTERS, orgs });
  }),

  http.get("*/api/kpis", ({ request }) => {
    const q = KpisQuery.safeParse(query(request));
    if (!q.success) return invalid(q.error);
    return json<KpiSnapshot>({ ...mockStream.db.kpis, window: q.data.window });
  }),

  http.post("*/api/sim/run", async ({ request }) => {
    const b = SimRunBody.safeParse(await readJson(request));
    if (!b.success) return invalid(b.error);
    const run = mockStream.runScenario(b.data.scenario, { speed: b.data.speed });
    if (!run) return fail(404, "not_found", `Scenario ${b.data.scenario} is not in mocks v1`);
    return json<SimRunResponse>(run, 202);
  }),

  http.get("*/api/whatsapp/webhook", ({ request }) => {
    const q = query(request);
    return q["hub.mode"] === "subscribe" && q["hub.challenge"]
      ? new Response(q["hub.challenge"])
      : fail(403, "validation", "Bad verify request");
  }),

  http.post("*/api/whatsapp/webhook", () => json({ received: true })),
];
