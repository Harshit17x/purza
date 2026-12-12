import type { FulfilmentMode, Offer, RequestState } from "@purza/shared";
import { buildTrack } from "../fixtures/geo";
import { getOrg, revealedFor } from "../fixtures/orgs";
import { entry, type TimelineEntry } from "./timeline";

export const TRACK_POINTS = 20;
const TRACK_STEP_MS = 1_000;

/**
 * Accept → release the rest → fulfilment assigned → picked → (rider track) → delivered → done.
 * Shared by the hingna-bearing scenario and by the mock accept handler, so a manual accept also
 * plays the rider and OTP handover.
 */
export function buildFulfilPhase(args: {
  state: RequestState;
  offerId: string;
  mode: FulfilmentMode;
  t0: string;
  startMs: number;
}): TimelineEntry[] {
  const { state, offerId, mode, t0 } = args;
  const req = state.request;
  const offer = state.offers.find((o) => o.id === offerId);
  if (!offer) throw new Error(`offer ${offerId} not on request ${req.id}`);

  const out: TimelineEntry[] = [];
  let ms = args.startMs;
  const push = (...e: TimelineEntry[]) => out.push(...e);

  // Accepting is one transaction: accept, release the rest, and move the request, all at the same instant
  // (entries at 0 ms replay synchronously, so the HTTP response already shows the result).
  const accepted: Offer = { ...offer, status: "accepted", orgRevealed: revealedFor(offer.orgId) };
  push(entry(t0, ms, "offer.accepted", req.id, accepted));
  for (const other of state.offers.filter((o) => o.id !== offerId && o.status === "open")) {
    push(entry(t0, ms, "offer.released", req.id, { ...other, status: "released" }));
  }
  push(entry(t0, ms, "request.updated", req.id, { ...req, status: "accepted" }));

  const base = { offerId, requestId: req.id, mode, otpRequired: true as const };
  ms += 1_000;
  push(
    entry(t0, ms, "fulfilment.updated", req.id, {
      ...base,
      etaMin: offer.etaMin,
      status: "assigned",
    }),
  );
  ms += 100;
  push(entry(t0, ms, "request.updated", req.id, { ...req, status: "fulfilling" }));

  ms += 3_000;
  if (mode === "rider") {
    const org = getOrg(offer.orgId);
    const track = buildTrack(
      { lat: org.approxLat, lon: org.approxLon },
      req.location,
      TRACK_POINTS,
      new Date(Date.parse(t0) + ms).toISOString(),
      TRACK_STEP_MS,
    );
    track.forEach((_, i) => {
      const etaMin = Math.round(offer.etaMin * (1 - i / (TRACK_POINTS - 1)));
      const status = "picked" as const;
      push(
        entry(t0, ms + i * TRACK_STEP_MS, "fulfilment.updated", req.id, {
          ...base,
          etaMin,
          status,
          track: track.slice(0, i + 1),
        }),
      );
    });
    ms += (TRACK_POINTS - 1) * TRACK_STEP_MS + 1_000;
    push(
      entry(t0, ms, "fulfilment.updated", req.id, {
        ...base,
        etaMin: 0,
        status: "delivered",
        track,
      }),
    );
  } else {
    // pickup or loan: the buyer collects; no rider track.
    push(
      entry(t0, ms, "fulfilment.updated", req.id, {
        ...base,
        etaMin: offer.etaMin,
        status: "picked",
      }),
    );
    ms += 8_000;
    push(entry(t0, ms, "fulfilment.updated", req.id, { ...base, etaMin: 0, status: "delivered" }));
  }
  ms += 500;
  push(entry(t0, ms, "request.updated", req.id, { ...req, status: "done" }));
  return out;
}
