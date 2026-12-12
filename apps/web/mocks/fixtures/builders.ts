import type {
  Candidate,
  RequestState,
  CandidateReply,
  EquivTier,
  Offer,
  OfferStatus,
  PartCondition,
  PartRequest,
  Reason,
  SignalKind,
} from "@purza/shared";
import { at, noisyOr, ringFor, roadDistanceM } from "./geo";
import { getOrg, orgId, revealedFor } from "./orgs";

/** Builders keep derived fields (distance, ring, pHas, trust, masking) consistent with the directory. */

export const reason = (signal: SignalKind, label: string, weight: number): Reason => ({
  signal,
  label,
  weight,
});

export function orgMaskedFor(req: PartRequest, nn: number) {
  const org = getOrg(orgId(nn));
  const distanceM = roadDistanceM(req.location, { lat: org.approxLat, lon: org.approxLon });
  return {
    org,
    orgMasked: { type: org.type, areaLabel: org.areaLabel, distanceM },
    ring: ringFor(req.location.clusterId, org.clusterId, distanceM),
  };
}

export interface CandidateProgress {
  pingedAt?: string;
  repliedAt?: string;
  reply?: CandidateReply;
}

export function makeCandidate(
  req: PartRequest,
  nn: number,
  reasons: Reason[],
  progress: CandidateProgress = {},
): Candidate {
  const { orgMasked, ring } = orgMaskedFor(req, nn);
  return {
    requestId: req.id,
    orgId: orgId(nn),
    orgMasked,
    pHas: noisyOr(reasons.map((r) => r.weight)),
    reasons,
    ring,
    ...progress,
  };
}

export interface OfferSpec {
  id: string;
  partTier: EquivTier;
  partLabel: string;
  qty: number;
  pricePaise?: number;
  condition: PartCondition;
  etaMin: number;
  score: number;
  status?: OfferStatus;
  proofPhotoUrl?: string;
}

export function makeOffer(req: PartRequest, nn: number, spec: OfferSpec): Offer {
  const { org, orgMasked } = orgMaskedFor(req, nn);
  const status = spec.status ?? "open";
  return {
    ...spec,
    requestId: req.id,
    orgId: org.id,
    orgMasked,
    trust: org.trust,
    status,
    ...(status === "accepted" ? { orgRevealed: revealedFor(org.id) } : {}),
  };
}

/** Sorting rules from the contract: candidates by pHas desc, offers by score desc. */
export const byPHas = (a: Candidate, b: Candidate) => b.pHas - a.pHas;
export const byScore = (a: Offer, b: Offer) => b.score - a.score;

// ── Request-state helpers shared by requests-open.ts and requests-closed.ts ──

export const MEDIA = "https://media.purza.test/mock";

export function buyerLocation(nn: number) {
  const org = getOrg(orgId(nn));
  return { clusterId: org.clusterId!, lat: org.approxLat, lon: org.approxLon };
}

export const progress = (t0: string, pingS: number, replyS?: number, reply?: CandidateReply) => ({
  pingedAt: at(t0, pingS * 1000),
  ...(replyS !== undefined ? { repliedAt: at(t0, replyS * 1000), reply } : {}),
});

export const state = (request: PartRequest, rest: Partial<RequestState> = {}): RequestState => ({
  request,
  candidates: (rest.candidates ?? []).sort(byPHas),
  offers: (rest.offers ?? []).sort(byScore),
  fulfilment: rest.fulfilment ?? null,
});
