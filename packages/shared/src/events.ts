import { z } from "zod";
import { Id, IsoDateTime } from "./primitives";
import { KpiSnapshot } from "./kpi";
import { Candidate, Fulfilment, Offer, PartRequest, Ring } from "./schemas";

/**
 * Realtime events (Supabase Realtime broadcast).
 * Channel "control-room" carries every event; channel "request:{id}" carries that request's events.
 * Broadcast `event` = envelope.type, broadcast `payload` = the whole envelope.
 */

export const CHANNELS = {
  controlRoom: "control-room",
  request: (requestId: string) => `request:${requestId}` as const,
} as const;

export const RingEscalated = z.object({
  requestId: Id,
  ring: Ring,
  /** Candidates newly pinged in this ring. */
  candidatesAdded: z.number().int().nonnegative(),
});
export type RingEscalated = z.infer<typeof RingEscalated>;

/** Request-scoped event: requestId is the request's id. */
const scoped = <T extends string, P extends z.ZodType>(type: T, payload: P) =>
  z.object({ type: z.literal(type), ts: IsoDateTime, requestId: Id, payload });

/** Global event (kpi.updated): requestId is null. */
const unscoped = <T extends string, P extends z.ZodType>(type: T, payload: P) =>
  z.object({ type: z.literal(type), ts: IsoDateTime, requestId: z.null(), payload });

export const PurzaEvent = z.discriminatedUnion("type", [
  scoped("request.created", PartRequest),
  scoped("request.parsed", PartRequest),
  /** Any other status change (needs_info, searching, offers, accepted, fulfilling, done, failed). */
  scoped("request.updated", PartRequest),
  scoped("ring.escalated", RingEscalated),
  scoped("candidate.pinged", Candidate),
  scoped("candidate.replied", Candidate),
  scoped("offer.created", Offer),
  scoped("offer.accepted", Offer),
  /** Every other open offer on the request, right after offer.accepted. */
  scoped("offer.released", Offer),
  scoped("fulfilment.updated", Fulfilment),
  unscoped("kpi.updated", KpiSnapshot),
]);
export type PurzaEvent = z.infer<typeof PurzaEvent>;
export type PurzaEventType = PurzaEvent["type"];
export type EventOf<T extends PurzaEventType> = Extract<PurzaEvent, { type: T }>;

export const EVENT_TYPES = [
  "request.created",
  "request.parsed",
  "request.updated",
  "ring.escalated",
  "candidate.pinged",
  "candidate.replied",
  "offer.created",
  "offer.accepted",
  "offer.released",
  "fulfilment.updated",
  "kpi.updated",
] as const satisfies readonly PurzaEventType[];
