import type { PartRequest } from "@purza/shared";
import { buildTrack } from "./geo";
import { getOrg, orgId } from "./orgs";
import { buyerLocation, makeCandidate, makeOffer, progress, reason, state } from "./builders";

/** Closed or late-stage requests: accepted, fulfilling, done, failed. Demo data. */

// ── accepted: identity revealed, fulfilment not yet assigned ────────────────
const accepted: PartRequest = {
  id: "req_belt_004",
  buyerOrgId: orgId(28),
  raw: { kind: "text", text: "B-52 V belt 3 nos urgent" },
  parsed: {
    family: "v_belt",
    designation: "B52",
    canonicalPartId: "part_vbelt_b52",
    dims: { length_in: 52 },
    qty: 3,
    acceptsEquivalent: true,
    acceptsUsed: false,
  },
  urgency: "today",
  location: buyerLocation(28),
  confidence: 0.93,
  missingQuestions: [],
  status: "accepted",
  createdAt: "2026-12-15T03:40:00Z",
};
export const acceptedState = state(accepted, {
  candidates: [
    makeCandidate(
      accepted,
      29,
      [reason("fresh_stock", "Confirmed in stock 5 days ago", 0.7)],
      progress(accepted.createdAt, 15, 160, "price"),
    ),
    makeCandidate(
      accepted,
      22,
      [
        reason("category_prior", "Belt dealer", 0.35),
        reason("reply_history", "Answered 4 of 6 belt pings", 0.3),
      ],
      progress(accepted.createdAt, 320, 450, "price"),
    ),
  ],
  offers: [
    makeOffer(accepted, 29, {
      id: "req_belt_004_off_a",
      partTier: "exact",
      partLabel: "B52 V-belt",
      qty: 3,
      pricePaise: 34_000,
      condition: "new",
      etaMin: 20,
      score: 0.86,
      status: "accepted",
    }),
    makeOffer(accepted, 22, {
      id: "req_belt_004_off_b",
      partTier: "exact",
      partLabel: "B52 V-belt",
      qty: 3,
      pricePaise: 30_000,
      condition: "new",
      etaMin: 50,
      score: 0.63,
      status: "released",
    }),
  ],
});

// ── fulfilling: rider on the way, 20-point track ────────────────────────────
const fulfilling: PartRequest = {
  id: "req_belt_003",
  buyerOrgId: orgId(13),
  raw: { kind: "text", text: "Fenner A-38 belt 2 nos, machine band hai" },
  parsed: {
    family: "v_belt",
    designation: "A38",
    canonicalPartId: "part_vbelt_a38",
    dims: { length_in: 38 },
    qty: 2,
    acceptsEquivalent: true,
    acceptsUsed: false,
    brandPref: "Fenner",
  },
  urgency: "line_down",
  location: buyerLocation(13),
  confidence: 0.95,
  missingQuestions: [],
  status: "fulfilling",
  createdAt: "2026-12-15T04:05:00Z",
};
const dealer09 = getOrg(orgId(9));
export const FULFILMENT_WITH_TRACK = {
  offerId: "req_belt_003_off_a",
  requestId: fulfilling.id,
  mode: "rider" as const,
  etaMin: 6,
  otpRequired: true as const,
  status: "picked" as const,
  track: buildTrack(
    { lat: dealer09.approxLat, lon: dealer09.approxLon },
    fulfilling.location,
    20,
    "2026-12-15T04:12:00Z",
    30_000,
  ),
};
export const fulfillingState = state(fulfilling, {
  candidates: [
    makeCandidate(
      fulfilling,
      9,
      [
        reason("fresh_stock", "Confirmed in stock 2 days ago", 0.7),
        reason("reply_history", "Answered 7 of 8 belt pings", 0.5),
      ],
      progress(fulfilling.createdAt, 12, 140, "price"),
    ),
  ],
  offers: [
    makeOffer(fulfilling, 9, {
      id: "req_belt_003_off_a",
      partTier: "exact",
      partLabel: "Fenner A-38",
      qty: 2,
      pricePaise: 22_000,
      condition: "new",
      etaMin: 18,
      score: 0.88,
      status: "accepted",
    }),
  ],
  fulfilment: FULFILMENT_WITH_TRACK,
});

// ── done: pickup, delivered ─────────────────────────────────────────────────
const done: PartRequest = {
  id: "req_seal_002",
  buyerOrgId: orgId(10),
  raw: { kind: "text", text: "oil seal 40x62x8 2 nos" },
  parsed: {
    family: "oil_seal",
    designation: "40x62x8",
    canonicalPartId: "part_seal_40x62x8",
    dims: { id: 40, od: 62, width: 8 },
    qty: 2,
    acceptsEquivalent: true,
    acceptsUsed: false,
  },
  urgency: "today",
  location: buyerLocation(10),
  confidence: 0.9,
  missingQuestions: [],
  status: "done",
  createdAt: "2026-12-15T02:10:00Z",
};
export const doneState = state(done, {
  candidates: [
    makeCandidate(
      done,
      14,
      [reason("fresh_stock", "Register photo, 4 days ago", 0.65)],
      progress(done.createdAt, 10, 190, "price"),
    ),
  ],
  offers: [
    makeOffer(done, 14, {
      id: "req_seal_002_off_a",
      partTier: "exact",
      partLabel: "NOK 40x62x8 TC",
      qty: 2,
      pricePaise: 9_000,
      condition: "new",
      etaMin: 30,
      score: 0.8,
      status: "accepted",
    }),
  ],
  fulfilment: {
    offerId: "req_seal_002_off_a",
    requestId: done.id,
    mode: "pickup",
    etaMin: 0,
    otpRequired: true,
    status: "delivered",
  },
});

// ── failed: all three rings exhausted ───────────────────────────────────────
const failed: PartRequest = {
  id: "req_sensor_008",
  buyerOrgId: orgId(15),
  raw: { kind: "text", text: "Omron E2E M18 PNP proximity sensor 1 no, line band" },
  parsed: {
    family: "prox_sensor",
    designation: "M18 PNP NO 8mm",
    dims: { thread: 18, sensing: 8 },
    qty: 1,
    acceptsEquivalent: true,
    acceptsUsed: false,
    brandPref: "Omron",
  },
  urgency: "line_down",
  location: buyerLocation(15),
  confidence: 0.88,
  missingQuestions: [],
  status: "failed",
  createdAt: "2026-12-15T01:20:00Z",
};
const sensorPrior = reason("category_prior", "Sensor and automation dealer", 0.3);
export const failedState = state(failed, {
  candidates: [
    makeCandidate(
      failed,
      8,
      [sensorPrior, reason("old_stock", "Register photo, 62 days ago", 0.15)],
      progress(failed.createdAt, 15, 120, "dont_have"),
    ),
    makeCandidate(
      failed,
      12,
      [reason("category_prior", "Repairs sensors", 0.2)],
      progress(failed.createdAt, 16, 300, "no_reply"),
    ),
    makeCandidate(failed, 35, [sensorPrior], progress(failed.createdAt, 301, 410, "dont_have")),
    makeCandidate(failed, 33, [sensorPrior], progress(failed.createdAt, 302, 600, "no_reply")),
    makeCandidate(
      failed,
      38,
      [reason("purchase_history", "Sold M18 sensors in July", 0.25)],
      progress(failed.createdAt, 601, 700, "dont_have"),
    ),
    makeCandidate(failed, 39, [sensorPrior], progress(failed.createdAt, 602, 900, "no_reply")),
  ],
});
