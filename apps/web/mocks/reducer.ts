import type { PurzaEvent, RequestState } from "@purza/shared";
import { byPHas, byScore } from "./fixtures/builders";

/**
 * Folds a realtime event into a request's state. Pure. Used by the mock store so GET /api/requests/:id
 * always agrees with what the stream has emitted. kpi.updated and ring.escalated leave state unchanged.
 */
export function reduceRequestState(
  state: RequestState | undefined,
  event: PurzaEvent,
): RequestState | undefined {
  switch (event.type) {
    case "request.created":
    case "request.parsed":
    case "request.updated":
      return state
        ? { ...state, request: event.payload }
        : { request: event.payload, candidates: [], offers: [], fulfilment: null };
    case "candidate.pinged":
    case "candidate.replied": {
      if (!state) return state;
      const others = state.candidates.filter((c) => c.orgId !== event.payload.orgId);
      return { ...state, candidates: [...others, event.payload].sort(byPHas) };
    }
    case "offer.created":
    case "offer.accepted":
    case "offer.released": {
      if (!state) return state;
      const others = state.offers.filter((o) => o.id !== event.payload.id);
      return { ...state, offers: [...others, event.payload].sort(byScore) };
    }
    case "fulfilment.updated":
      return state ? { ...state, fulfilment: event.payload } : state;
    case "ring.escalated":
    case "kpi.updated":
      return state;
  }
}
