import { z } from "zod";
import { ClusterId, Id, IsoDateTime, Paise } from "./primitives";
import { KpiWindow } from "./kpi";
import { Cluster, OrgDirectoryEntry } from "./directory";
import {
  Candidate,
  Fulfilment,
  FulfilmentMode,
  GeoPoint,
  Offer,
  PartRequest,
  RawInput,
  RequestStatus,
  Urgency,
} from "./schemas";

/** HTTP bodies, queries and responses. All JSON unless noted; every handler validates with these. */

// ─── Requests ───────────────────────────────────────────────────────────────

/** POST /api/requests (application/json). */
export const CreateRequestBody = z.object({
  buyerOrgId: Id,
  raw: RawInput,
  /** Inferred from the text when absent ("line band hai" → line_down). */
  urgency: Urgency.optional(),
  downtimeCostPerHrPaise: Paise.optional(),
  /** Defaults to the buyer org's location. */
  location: GeoPoint.optional(),
});
export type CreateRequestBody = z.infer<typeof CreateRequestBody>;

/**
 * POST /api/requests (multipart/form-data) for voice/photo uploads:
 * field `meta` = JSON of this schema, field `file` = the media. The server stores it and fills raw.mediaUrl.
 */
export const CreateRequestUploadMeta = CreateRequestBody.omit({ raw: true }).extend({
  kind: z.enum(["voice", "photo"]),
  /** Optional caption sent with the photo/voice note. */
  text: z.string().optional(),
});
export type CreateRequestUploadMeta = z.infer<typeof CreateRequestUploadMeta>;

/** Full state of one request: GET /api/requests/:id and the response of every request mutation. */
export const RequestState = z.object({
  request: PartRequest,
  /** Sorted by pHas desc. */
  candidates: z.array(Candidate),
  /** Sorted by score desc. */
  offers: z.array(Offer),
  fulfilment: Fulfilment.nullable(),
});
export type RequestState = z.infer<typeof RequestState>;

/** GET /api/requests?status=&limit= — initial load of the control-room feed (Realtime does the rest). */
export const ListRequestsQuery = z.object({
  status: RequestStatus.optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});
export type ListRequestsQuery = z.infer<typeof ListRequestsQuery>;

export const ListRequestsResponse = z.object({
  /** Newest first. */
  requests: z.array(PartRequest),
});
export type ListRequestsResponse = z.infer<typeof ListRequestsResponse>;

/**
 * POST /api/requests/:id/answer. `questionId` must match missingQuestions[0].id, otherwise 409 (stale answer).
 * `answer` is a choice number ("1"), a choice label, or free text when the question has no choices.
 */
export const AnswerBody = z.object({
  questionId: Id,
  answer: z.string().min(1).max(500),
});
export type AnswerBody = z.infer<typeof AnswerBody>;

// ─── Offers ─────────────────────────────────────────────────────────────────

/** POST /api/offers/:id/accept — returns RequestState with the accepted offer's orgRevealed set. */
export const AcceptOfferBody = z.object({
  mode: FulfilmentMode.default("pickup"),
  expectedPricePaise: Paise.optional(),
  reviewed: z.boolean().optional(),
});
export type AcceptOfferBody = z.infer<typeof AcceptOfferBody>;

// ─── Directory & KPIs ───────────────────────────────────────────────────────

export const OrgsQuery = z.object({ cluster: ClusterId.optional() });
export type OrgsQuery = z.infer<typeof OrgsQuery>;

export const OrgsResponse = z.object({
  clusters: z.array(Cluster),
  orgs: z.array(OrgDirectoryEntry),
});
export type OrgsResponse = z.infer<typeof OrgsResponse>;

export const KpisQuery = z.object({ window: KpiWindow.default("24h") });
export type KpisQuery = z.infer<typeof KpisQuery>;

// ─── Simulation (only when SIM_MODE=1; otherwise 403 sim_disabled) ──────────

export const SimScenarioId = z.enum([
  "hingna-bearing",
  "no-reply-escalation",
  "equivalent-only",
  "ledger-ingest",
  /** A request posted to the public HTTP API: fictional shops answer, no real chat is contacted. */
  "api",
]);
export type SimScenarioId = z.infer<typeof SimScenarioId>;

export const SimRunBody = z.object({
  scenario: SimScenarioId,
  /** Playback speed multiplier; 1 = scenario time. */
  speed: z.number().min(0.25).max(20).default(1),
});
export type SimRunBody = z.infer<typeof SimRunBody>;

export const SimRunResponse = z.object({
  runId: Id,
  scenario: SimScenarioId,
  /** null for scenarios that create no request (ledger-ingest). */
  requestId: Id.nullable(),
  startedAt: IsoDateTime,
  /** Wall-clock duration at the requested speed. */
  durationMs: z.number().int().nonnegative(),
});
export type SimRunResponse = z.infer<typeof SimRunResponse>;

// ─── Errors ─────────────────────────────────────────────────────────────────

export const ApiErrorCode = z.enum([
  "validation", // 400
  "not_found", // 404
  "conflict", // 409, e.g. offer already accepted / released
  "sim_disabled", // 403
  "rate_limited", // 429
  "upstream_timeout", // 504, LLM/ASR/channel
  "internal", // 500
]);
export type ApiErrorCode = z.infer<typeof ApiErrorCode>;

export const ApiError = z.object({
  error: z.object({
    code: ApiErrorCode,
    message: z.string(),
    details: z.unknown().optional(),
  }),
});
export type ApiError = z.infer<typeof ApiError>;
