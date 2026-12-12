import type {
  CandidateReply,
  GeoPoint,
  PartRequest,
  RawInput,
  Reason,
  RequestState,
} from "@purza/shared";
import { at } from "../fixtures/geo";
import { kpiSnapshot } from "../fixtures/kpis";
import { orgId } from "../fixtures/orgs";
import { makeCandidate, makeOffer, reason, type OfferSpec } from "../fixtures/builders";
import { buildFulfilPhase } from "./fulfil";
import { entry, sortTimeline, stateAt, type TimelineEntry } from "./timeline";

/**
 * hingna-bearing: the happy path, compressed to about 80 s for the mock stream.
 * (The real sim in Phase 5 runs about 2.5 min; ring 2 escalates at +5 min there, at +30.5 s here.)
 *
 *   0.0 s   request.created ("SKF 6205 2rs bearing 2 pcs line band hai Hingna")
 *   1.5 s   request.parsed → searching
 *   2.0 s   ring 1 (6 candidates) pinged over the next 3 s
 *   9.0 s   dealer says no · 14.0 s first priced offer (exact) → status offers
 *  30.0 s   two no-replies time out; only 1 offer, so ring 2 opens (2 candidates)
 *  34–46 s  three more offers: interchangeable/surplus, substitute/used, interchangeable/refurb
 *  55.0 s   buyer accepts the exact offer → others released → rider assigned
 *  59–78 s  rider track, 20 points → delivered (OTP) → done at ~79.6 s
 */

export const HINGNA_T0 = "2026-12-15T04:30:00Z";
export const HINGNA_REQUEST_ID = "req_hingna_001";
export const HINGNA_BUYER = orgId(1);
export const HINGNA_TEXT = "SKF 6205 2rs bearing 2 pcs line band hai Hingna";
/** Scenario time at which every offer is in and nothing is accepted yet (status "offers"). */
export const HINGNA_OFFERS_SNAPSHOT_MS = 46_000;
export const HINGNA_ACCEPT_MS = 55_000;

interface Spec {
  nn: number;
  reasons: Reason[];
  pingMs: number;
  reply?: { ms: number; kind: CandidateReply; offer?: Omit<OfferSpec, "id"> & { key: string } };
}

// prettier-ignore
const SPECS: Spec[] = [
  { nn: 2, pingMs: 2_500,
    reasons: [reason("fresh_stock", "Confirmed in stock 3 days ago", 0.7), reason("reply_history", "Answered 9 of 10 bearing pings", 0.45)],
    reply: { ms: 14_000, kind: "price", offer: { key: "a", partTier: "exact", partLabel: "SKF 6205-2RS", qty: 2, pricePaise: 42_000, condition: "new", etaMin: 25, score: 0.84 } } },
  { nn: 3, pingMs: 3_000,
    reasons: [reason("fleet_graph", "Runs 4 machines that take 6205-2RS", 0.5), reason("purchase_history", "Bought 6205-2RS ×10 in October", 0.4)],
    reply: { ms: 34_000, kind: "have", offer: { key: "b", partTier: "interchangeable", partLabel: "NBC 6205-2RS", qty: 2, condition: "surplus", etaMin: 40, score: 0.66 } } },
  { nn: 4, pingMs: 3_500,
    reasons: [reason("old_stock", "Register photo, 21 days ago", 0.45), reason("category_prior", "Repair shops here often keep 62xx bearings", 0.25)],
    reply: { ms: 38_000, kind: "price", offer: { key: "c", partTier: "substitute", partLabel: "6205-ZZ (metal shields, not sealed)", qty: 2, pricePaise: 15_000, condition: "used", etaMin: 15, score: 0.62 } } },
  { nn: 5, pingMs: 4_000,
    reasons: [reason("category_prior", "Bearing dealer in this cluster", 0.35), reason("old_stock", "Register photo, 48 days ago", 0.2)],
    reply: { ms: 9_000, kind: "dont_have" } },
  { nn: 6, pingMs: 4_500, reasons: [reason("fleet_graph", "Same CNC lathe model as yours", 0.3)], reply: { ms: 30_000, kind: "no_reply" } },
  { nn: 7, pingMs: 5_000, reasons: [reason("category_prior", "Repair shops here often keep 62xx bearings", 0.25)], reply: { ms: 30_100, kind: "no_reply" } },
  { nn: 27, pingMs: 31_000,
    reasons: [reason("fresh_stock", "Spreadsheet upload, 6 days ago", 0.6), reason("reply_history", "Answered 5 of 7 bearing pings", 0.3)],
    reply: { ms: 45_000, kind: "price", offer: { key: "d", partTier: "interchangeable", partLabel: "FAG 6205-2RSR", qty: 2, pricePaise: 36_000, condition: "refurb", etaMin: 55, score: 0.55 } } },
  { nn: 19, pingMs: 31_500,
    reasons: [reason("purchase_history", "Bought 6205 bearings in August", 0.3), reason("category_prior", "Plant with conveyor lines", 0.15)] },
];

export interface HingnaOptions {
  requestId?: string;
  raw?: RawInput;
  buyerOrgId?: string;
  /** Defaults to the demo buyer in Hingna; distances and rings are recomputed from it. */
  location?: GeoPoint;
  t0?: string;
}

export interface HingnaScenario {
  request: PartRequest;
  /** Up to the last offer (status "offers"). */
  search: TimelineEntry[];
  /** search + accept the exact offer + rider fulfilment + done. */
  full: TimelineEntry[];
  offersSnapshot: RequestState;
}

export function buildHingnaBearing(opts: HingnaOptions = {}): HingnaScenario {
  const t0 = opts.t0 ?? HINGNA_T0;
  const id = opts.requestId ?? HINGNA_REQUEST_ID;
  const request: PartRequest = {
    id,
    buyerOrgId: opts.buyerOrgId ?? HINGNA_BUYER,
    raw: opts.raw ?? { kind: "text", text: HINGNA_TEXT },
    parsed: {
      family: "ball_bearing",
      designation: "6205-2RS",
      canonicalPartId: "part_6205_2rs",
      dims: { bore: 25, od: 52, width: 15 },
      qty: 2,
      acceptsEquivalent: true,
      acceptsUsed: true,
      brandPref: "SKF",
    },
    urgency: "line_down",
    downtimeCostPerHrPaise: 4_000_000,
    location: opts.location ?? { clusterId: "hingna_midc", lat: 21.1015, lon: 78.964 },
    confidence: 0.96,
    missingQuestions: [],
    status: "searching",
    createdAt: t0,
  };

  const e: TimelineEntry[] = [
    entry(t0, 0, "request.created", id, {
      ...request,
      parsed: null,
      confidence: 0,
      status: "parsing",
    }),
    entry(t0, 1_500, "request.parsed", id, request),
  ];

  const ringCount = { 1: 0, 2: 0, 3: 0 };
  let firstOfferMs = Infinity;
  for (const s of SPECS) {
    const pinged = makeCandidate(request, s.nn, s.reasons, { pingedAt: at(t0, s.pingMs) });
    ringCount[pinged.ring] += 1;
    e.push(entry(t0, s.pingMs, "candidate.pinged", id, pinged));
    if (!s.reply) continue;
    const replied = { ...pinged, repliedAt: at(t0, s.reply.ms), reply: s.reply.kind };
    e.push(entry(t0, s.reply.ms, "candidate.replied", id, replied));
    if (s.reply.offer) {
      const { key, ...spec } = s.reply.offer;
      const offerMs = s.reply.ms + 500;
      firstOfferMs = Math.min(firstOfferMs, offerMs);
      e.push(
        entry(
          t0,
          offerMs,
          "offer.created",
          id,
          makeOffer(request, s.nn, { id: `${id}_off_${key}`, ...spec }),
        ),
      );
    }
  }
  e.push(
    entry(t0, 2_000, "ring.escalated", id, {
      requestId: id,
      ring: 1,
      candidatesAdded: ringCount[1],
    }),
  );
  e.push(
    entry(t0, 30_500, "ring.escalated", id, {
      requestId: id,
      ring: 2,
      candidatesAdded: ringCount[2],
    }),
  );
  e.push(entry(t0, firstOfferMs + 100, "request.updated", id, { ...request, status: "offers" }));
  e.push(
    entry(
      t0,
      firstOfferMs + 400,
      "kpi.updated",
      null,
      kpiSnapshot("24h", at(t0, firstOfferMs + 400)),
    ),
  );

  const search = sortTimeline(e);
  const offersSnapshot = stateAt(search, HINGNA_OFFERS_SNAPSHOT_MS);
  const fulfil = buildFulfilPhase({
    state: offersSnapshot,
    offerId: `${id}_off_a`,
    mode: "rider",
    t0,
    startMs: HINGNA_ACCEPT_MS,
  });
  const endMs = fulfil.at(-1)!.atMs;
  const kpiEnd = entry(
    t0,
    endMs + 200,
    "kpi.updated",
    null,
    kpiSnapshot("24h", at(t0, endMs + 200)),
  );
  return { request, search, full: sortTimeline([...search, ...fulfil, kpiEnd]), offersSnapshot };
}
