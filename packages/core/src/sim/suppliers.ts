import type { OrgType, SimScenarioId } from "@purza/shared";
import { seededRng } from "../runtime";

/**
 * Fake suppliers for simulation mode. Each pinged supplier decides, deterministically from
 * (request, org), whether and when it replies and what it writes. The replies go through the real
 * reply parser and the real orchestrator, exactly like a phone reply would.
 */

export interface SimSupplier {
  requestId: string;
  orgId: string;
  type: OrgType;
  pHas: number;
  ring: 1 | 2 | 3;
}

export interface SimPlan {
  /** Seconds after the ping, in scenario time. */
  delaySec: number;
  text: string;
}

export function seedFrom(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

const HAVE = ["1", "haan hai", "1 available", "हाँ है", "yes", "stock hai"];
const NO = ["2", "nahi hai", "2", "नहीं", "no stock", "khatam"];
const BASE_PRICE: Record<OrgType, number> = {
  dealer: 380,
  repair_shop: 420,
  factory: 300,
  runner: 450,
};

/** null = this supplier never replies. */
export function planSimReply(
  s: SimSupplier,
  scenario: SimScenarioId = "hingna-bearing",
): SimPlan | null {
  const rng = seededRng(seedFrom(`${s.requestId}:${s.orgId}`));
  if (scenario === "no-reply-escalation" && s.ring === 1) return null;
  const replies = rng() < (s.type === "factory" ? 0.6 : 0.85);
  if (!replies) return null;
  const delaySec = Math.round(25 + rng() * (s.type === "dealer" ? 90 : 200));
  const has = rng() < Math.min(0.95, s.pHas * 1.4);
  if (!has) return { delaySec, text: NO[Math.floor(rng() * NO.length)]! };

  const price = Math.round((BASE_PRICE[s.type] * (0.85 + rng() * 0.4)) / 10) * 10;
  const roll = rng();
  if (scenario === "equivalent-only") return { delaySec, text: `NBC brand hai, ${price} rs` };
  if (s.type === "factory") return { delaySec, text: `spare hai, surplus, ${price} rs` };
  if (roll < 0.45) return { delaySec, text: `${price}` };
  if (roll < 0.7) return { delaySec, text: `haan hai ₹${price}` };
  return { delaySec, text: HAVE[Math.floor(rng() * HAVE.length)]! };
}
