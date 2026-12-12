import { PurzaEvent, type PartRequest, type RequestState } from "@purza/shared";

const byPHasDesc = (a: { pHas: number }, b: { pHas: number }) => b.pHas - a.pHas;
const byScoreDesc = (a: { score: number }, b: { score: number }) => b.score - a.score;

/**
 * Pure client-side state reducer for RequestState. Mirrors mocks/reducer.ts and stays resilient
 * against unknown event types (ignored per docs/CONTRACT.md).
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
      return { ...state, candidates: [...others, event.payload].sort(byPHasDesc) };
    }
    case "offer.created":
    case "offer.accepted":
    case "offer.released": {
      if (!state) return state;
      const others = state.offers.filter((o) => o.id !== event.payload.id);
      return { ...state, offers: [...others, event.payload].sort(byScoreDesc) };
    }
    case "fulfilment.updated":
      return state ? { ...state, fulfilment: event.payload } : state;
    case "ring.escalated":
    case "kpi.updated":
      return state;
    default:
      return state;
  }
}

/** Upserts request updates into the control-room list, keeping newest-first order. */
export function applyControlRoomListEvent(
  requests: readonly PartRequest[],
  event: PurzaEvent,
): PartRequest[] {
  if (
    event.type !== "request.created" &&
    event.type !== "request.parsed" &&
    event.type !== "request.updated"
  ) {
    return [...requests];
  }
  const rest = requests.filter((r) => r.id !== event.payload.id);
  return [event.payload, ...rest].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
}

/**
 * Subscribes to Purza broadcast events on `control-room` or `request:{id}`.
 * Validates incoming payloads with PurzaEvent and ignores unknown event types per contract.
 */
export function subscribePurzaChannel(
  channel: string,
  onEvent: (event: PurzaEvent) => void,
): () => void {
  const dispatch = (raw: unknown) => {
    const parsed = PurzaEvent.safeParse(raw);
    if (parsed.success) {
      onEvent(parsed.data);
    }
  };

  if (process.env.NEXT_PUBLIC_USE_MOCKS === "1") {
    // Loaded on demand so the mock fixtures never ship in a live build.
    let off = () => {};
    let closed = false;
    void import("@/mocks/stream").then(({ mockStream }) => {
      if (!closed) off = mockStream.subscribe(channel, (event) => dispatch(event));
    });
    return () => {
      closed = true;
      off();
    };
  }

  // Phase 3 wires Supabase Realtime broadcast here when NEXT_PUBLIC_USE_MOCKS=0.
  return () => {};
}
