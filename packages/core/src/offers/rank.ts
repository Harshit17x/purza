import type { EquivTier, FulfilmentMode } from "@purza/shared";

/**
 * Offer ETA and score. score = 0.35·speed + 0.25·priceFit + 0.20·trust + 0.15·tier + 0.05·freshness.
 */

/** City speed for a pickup or a rider, km/h, plus handling minutes. */
const KMH: Record<FulfilmentMode, number> = { pickup: 22, rider: 25, loan: 22 };
const HANDLING_MIN = 10;

export function etaMinFor(distanceM: number, mode: FulfilmentMode = "pickup"): number {
  return Math.round(HANDLING_MIN + (distanceM / 1000 / KMH[mode]) * 60);
}

const TIER_SCORE: Record<EquivTier, number> = { exact: 1, interchangeable: 0.7, substitute: 0.4 };

export interface OfferFacts {
  id: string;
  etaMin: number;
  pricePaise?: number | undefined;
  trustScore: number;
  tier: EquivTier;
  /** Minutes from ping to reply. */
  replyMin: number;
}

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const round3 = (x: number) => Math.round(x * 1000) / 1000;

/** Scores every open offer of one request together (price fit is relative to the cheapest). */
export function scoreOffers(offers: OfferFacts[]): Map<string, number> {
  const prices = offers
    .map((o) => o.pricePaise)
    .filter((p): p is number => p !== undefined && p > 0);
  const cheapest = prices.length ? Math.min(...prices) : undefined;
  return new Map(
    offers.map((o) => {
      const speed = clamp01(1 - o.etaMin / 120);
      const priceFit = o.pricePaise && cheapest ? clamp01(cheapest / o.pricePaise) : 0.5;
      const fresh = clamp01(1 - o.replyMin / 30);
      const s =
        0.35 * speed +
        0.25 * priceFit +
        0.2 * clamp01(o.trustScore) +
        0.15 * TIER_SCORE[o.tier] +
        0.05 * fresh;
      return [o.id, round3(clamp01(s))];
    }),
  );
}

/** Exact unless the supplier named a different brand from the one the buyer asked for. */
export function tierFor(
  brandOffered: string | undefined,
  brandPref: string | undefined,
): EquivTier {
  if (!brandOffered || !brandPref) return "exact";
  return brandOffered.toUpperCase() === brandPref.toUpperCase() ? "exact" : "interchangeable";
}
