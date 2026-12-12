import type {
  Candidate,
  EquivTier,
  OrgType,
  PartFamily,
  Reason,
  Ring,
  StockSource,
} from "@purza/shared";
import { ringFor, roadDistanceM } from "./geo";

/**
 * Who probably has the part. Each signal i gives a strength sᵢ ∈ [0,1] and a weight wᵢ ∈ [0,1];
 * pHas = 1 − Π(1 − wᵢ·sᵢ) (noisy-OR: any one strong signal is enough, weak ones add up but never
 * reach certainty). Every contribution becomes a human-readable reason.
 */

const DAY_MS = 86_400_000;

/** Stock confirmed within this many days counts as fresh; older stock decays. */
export const FRESH_DAYS = 7;

/** Decay constant per family, days: s = exp(−Δdays / halfLife). */
export const HALF_LIFE_DAYS: Partial<Record<PartFamily, number>> = {
  ball_bearing: 60,
  roller_bearing: 60,
  v_belt: 60,
  timing_belt: 60,
  oil_seal: 45,
  o_ring: 45,
  prox_sensor: 45,
};
const DEFAULT_HALF_LIFE = 45;

export const WEIGHTS = {
  fresh_stock: 0.9,
  old_stock: 0.8,
  category_prior: 1,
  fleet_graph: 0.5,
  reply_history: 0.45,
  purchase_history: 0.5,
} as const;

/** How likely an org of this type that lists the family keeps it on the shelf. */
export const CATEGORY_PRIOR: Record<OrgType, number> = {
  dealer: 0.35,
  repair_shop: 0.2,
  factory: 0.06,
  runner: 0.03,
};

/** Stock of an equivalent part counts for less: the buyer may not take it. */
export const TIER_FACTOR: Record<EquivTier, number> = {
  exact: 1,
  interchangeable: 0.9,
  substitute: 0.5,
};

export interface StockFact {
  partLabel: string;
  tier: EquivTier;
  source: StockSource;
  confidence: number;
  confirmedAt: Date;
}

export interface OrgFacts {
  orgId: string;
  type: OrgType;
  areaLabel: string;
  clusterId: string | null;
  lat: number;
  lon: number;
  families: PartFamily[];
  /** Published inventory rows for the part or its equivalents. */
  stock: StockFact[];
  /** Machines this org runs whose model uses the part. */
  fleet: { model: string; machines: number; qtyPerMachine: number }[];
  /** Past pings for this family: how often the org said it had the part. */
  replies: { asked: number; had: number };
  /** Completed handovers of this exact part. */
  suppliedBefore: number;
  /** Times in the top 3 of recent requests (fairness: spreads first pings). */
  recentTopSlots: number;
}

export interface MatchQuery {
  requestId: string;
  family: PartFamily;
  /** Buyer location. */
  clusterId: string;
  lat: number;
  lon: number;
  now: Date;
}

const SOURCE_LABEL: Record<StockSource, string> = {
  confirmed_reply: "Confirmed on chat",
  spreadsheet: "Stock sheet",
  paper_photo: "Register photo",
  voice: "Voice note",
  history: "Sold before",
};

const FAMILY_NOUN: Record<PartFamily, string> = {
  ball_bearing: "bearing",
  roller_bearing: "bearing",
  v_belt: "belt",
  timing_belt: "belt",
  oil_seal: "seal",
  o_ring: "O-ring",
  prox_sensor: "sensor",
  solenoid_valve: "valve",
  contactor: "contactor",
  other: "parts",
};

const PLURAL: Record<PartFamily, string> = {
  ball_bearing: "bearings",
  roller_bearing: "bearings",
  v_belt: "V-belts",
  timing_belt: "timing belts",
  oil_seal: "oil seals",
  o_ring: "O-rings",
  prox_sensor: "sensors",
  solenoid_valve: "solenoid valves",
  contactor: "contactors",
  other: "parts",
};

const categoryLabel = (type: OrgType, family: PartFamily) =>
  ({
    dealer: `${capitalise(FAMILY_NOUN[family])} dealer`,
    repair_shop: `Repair shop that stocks ${PLURAL[family]}`,
    factory: `Factory that uses ${PLURAL[family]}`,
    runner: `Runner who buys ${PLURAL[family]}`,
  })[type];

const ago = (days: number) =>
  days < 1 ? "today" : days < 2 ? "1 day ago" : `${Math.floor(days)} days ago`;
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const round3 = (x: number) => Math.round(x * 1000) / 1000;

export const decay = (days: number, halfLife: number) => Math.exp(-Math.max(0, days) / halfLife);

export function noisyOr(contributions: number[]): number {
  return clamp01(1 - contributions.reduce((miss, c) => miss * (1 - clamp01(c)), 1));
}

/** Every signal for one org, strongest first. Zero contributions are dropped. */
export function signalsFor(org: OrgFacts, q: MatchQuery): Reason[] {
  const reasons: Reason[] = [];
  const add = (signal: Reason["signal"], strength: number, label: string) => {
    const weight = round3(WEIGHTS[signal] * clamp01(strength));
    if (weight > 0) reasons.push({ signal, label, weight });
  };
  const halfLife = HALF_LIFE_DAYS[q.family] ?? DEFAULT_HALF_LIFE;

  // Stock: the best fresh row and the best old row each count once.
  let fresh: [number, string] | undefined;
  let old: [number, string] | undefined;
  for (const s of org.stock) {
    const days = (q.now.getTime() - s.confirmedAt.getTime()) / DAY_MS;
    const tierNote = s.tier === "exact" ? "" : ` (${s.tier}: ${s.partLabel})`;
    const label = `${SOURCE_LABEL[s.source]}, ${ago(days)}${tierNote}`;
    const base = s.confidence * TIER_FACTOR[s.tier];
    if (days <= FRESH_DAYS) {
      if (!fresh || base > fresh[0]) fresh = [base, label];
    } else {
      const strength = base * decay(days, halfLife);
      if (!old || strength > old[0]) old = [strength, label];
    }
  }
  if (fresh) add("fresh_stock", fresh[0], fresh[1]);
  if (old) add("old_stock", old[0], old[1]);

  if (org.families.includes(q.family)) {
    add("category_prior", CATEGORY_PRIOR[org.type], categoryLabel(org.type, q.family));
  }

  const units = org.fleet.reduce((n, f) => n + f.machines * f.qtyPerMachine, 0);
  if (units > 0) {
    const top = [...org.fleet].sort((a, b) => b.machines - a.machines)[0]!;
    const more = org.fleet.length > 1 ? ` and ${org.fleet.length - 1} more model(s)` : "";
    add(
      "fleet_graph",
      1 - Math.exp(-0.35 * units),
      `Runs ${top.machines} × ${top.model}${more} that use this part`,
    );
  }

  // Beta(1 + had, 1 + asked − had) posterior mean. Noisy-OR can only add evidence, so a shop that
  // never had the part gets no reply-history signal rather than a small positive one.
  if (org.replies.had > 0) {
    const mean = (1 + org.replies.had) / (2 + org.replies.asked);
    add(
      "reply_history",
      mean,
      `Had it ${org.replies.had} of ${org.replies.asked} times when asked`,
    );
  }

  if (org.suppliedBefore > 0) {
    const n = org.suppliedBefore;
    add(
      "purchase_history",
      Math.min(1, n / 3),
      `Supplied this part ${n} time${n === 1 ? "" : "s"} before`,
    );
  }

  return reasons.sort((a, b) => b.weight - a.weight);
}

const capitalise = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export interface RankOptions {
  /** Candidates returned. */
  limit?: number;
  /** Below this pHas an org is not worth a ping. */
  minPHas?: number;
  /** Ring 3 is used only when rings 1–2 give fewer than this many. */
  minCandidates?: number;
  /** Ranking penalty per recent top-3 slot (fairness), capped at maxFairnessPenalty. */
  fairnessPenalty?: number;
  maxFairnessPenalty?: number;
}

export interface Ranked extends Candidate {
  distanceM: number;
  /** pHas after the fairness penalty; used only for ordering. */
  rankScore: number;
}

/**
 * Score and rank orgs for one request. Ordering uses pHas with a small penalty for orgs that took
 * many recent top-3 slots, so near-ties rotate instead of one shop getting every first ping;
 * the reported pHas is unpenalised.
 */
export function rankCandidates(orgs: OrgFacts[], q: MatchQuery, opts: RankOptions = {}): Ranked[] {
  const {
    limit = 12,
    minPHas = 0.05,
    minCandidates = 6,
    fairnessPenalty = 0.04,
    maxFairnessPenalty = 0.2,
  } = opts;
  const scored = orgs.map((org) => {
    const reasons = signalsFor(org, q);
    const pHas = round3(noisyOr(reasons.map((r) => r.weight)));
    const distanceM = roadDistanceM(q, org);
    const ring: Ring = ringFor(distanceM, org.clusterId === q.clusterId);
    const penalty = Math.min(maxFairnessPenalty, fairnessPenalty * org.recentTopSlots);
    const candidate: Ranked = {
      requestId: q.requestId,
      orgId: org.orgId,
      orgMasked: { type: org.type, areaLabel: org.areaLabel, distanceM },
      pHas,
      reasons,
      ring,
      distanceM,
      rankScore: pHas * (1 - penalty),
    };
    return candidate;
  });
  const byRank = (a: Ranked, b: Ranked) =>
    b.rankScore - a.rankScore ||
    a.ring - b.ring ||
    a.distanceM - b.distanceM ||
    (a.orgId < b.orgId ? -1 : 1);
  const viable = scored.filter((c) => c.pHas >= minPHas).sort(byRank);
  const near = viable.filter((c) => c.ring < 3);
  const pool = near.length >= minCandidates ? near : viable;
  return pool.slice(0, limit);
}
