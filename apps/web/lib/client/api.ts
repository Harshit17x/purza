import {
  ApiError,
  type AcceptOfferBody,
  type AnswerBody,
  type ApiErrorCode,
  type FulfilmentMode,
  KpiSnapshot,
  type KpiWindow,
  ListRequestsResponse,
  OrgsResponse,
  RequestState,
  type RequestStatus,
  SimRunResponse,
  type SimScenarioId,
} from "@purza/shared";
import type { z } from "zod";

export class ApiRequestError extends Error {
  readonly status: number;
  readonly code: ApiErrorCode;
  readonly details?: unknown;

  constructor(status: number, code: ApiErrorCode, message: string, details?: unknown) {
    super(message);
    this.name = "ApiRequestError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

async function requestJson<T>(url: string, schema: z.ZodType<T>, init?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    ...init,
    headers: {
      ...(init?.body ? { "content-type": "application/json" } : {}),
      ...init?.headers,
    },
  });

  const payload: unknown = await response.json().catch(() => undefined);

  if (!response.ok) {
    const parsedErr = ApiError.safeParse(payload);
    if (parsedErr.success) {
      throw new ApiRequestError(
        response.status,
        parsedErr.data.error.code,
        parsedErr.data.error.message,
        parsedErr.data.error.details,
      );
    }
    throw new ApiRequestError(
      response.status,
      "internal",
      `Request failed (${response.status})`,
      payload,
    );
  }

  return schema.parse(payload);
}

export function fetchRequests(params?: {
  status?: RequestStatus;
  limit?: number;
}): Promise<ListRequestsResponse> {
  const search = new URLSearchParams();
  if (params?.status) search.set("status", params.status);
  if (params?.limit !== undefined) search.set("limit", String(params.limit));
  const qs = search.toString();
  return requestJson(`/api/requests${qs ? `?${qs}` : ""}`, ListRequestsResponse);
}

export function fetchRequestState(id: string): Promise<RequestState> {
  return requestJson(`/api/requests/${encodeURIComponent(id)}`, RequestState);
}

export function fetchOrgs(cluster?: string): Promise<OrgsResponse> {
  const qs = cluster ? `?cluster=${encodeURIComponent(cluster)}` : "";
  return requestJson(`/api/orgs${qs}`, OrgsResponse);
}

export function fetchKpis(window: KpiWindow = "24h"): Promise<KpiSnapshot> {
  return requestJson(`/api/kpis?window=${encodeURIComponent(window)}`, KpiSnapshot);
}

export function answerRequestQuestion(requestId: string, body: AnswerBody): Promise<RequestState> {
  return requestJson(`/api/requests/${encodeURIComponent(requestId)}/answer`, RequestState, {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export function acceptOffer(
  offerId: string,
  mode: FulfilmentMode = "pickup",
  terms: Omit<AcceptOfferBody, "mode"> = {},
): Promise<RequestState> {
  const body: AcceptOfferBody = { ...terms, mode };
  return requestJson(`/api/offers/${encodeURIComponent(offerId)}/accept`, RequestState, {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export function runSimScenario(
  scenario: SimScenarioId = "hingna-bearing",
  speed = 1,
): Promise<SimRunResponse> {
  return requestJson("/api/sim/run", SimRunResponse, {
    method: "POST",
    body: JSON.stringify({ scenario, speed }),
  });
}
