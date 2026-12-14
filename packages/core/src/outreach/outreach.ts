import type { CandidateReply, Ring, RequestStatus, Urgency } from "@purza/shared";

/**
 * When to ping whom. Ring 1 is pinged as soon as the part is known; if no supplier has confirmed
 * stock, ring 2 joins after 5 minutes and ring 3 after 10. With still nothing after 20 minutes, or
 * once every pinged supplier has said no and no ring is left, the request fails.
 */

export const ESCALATE_AFTER_MIN: Record<2 | 3, number> = { 2: 5, 3: 10 };
export const FAIL_AFTER_MIN = 20;

export interface LoopCandidate {
  orgId: string;
  ring: Ring;
  pingedAt?: Date | undefined;
  reply?: CandidateReply | undefined;
}

export interface LoopState {
  status: RequestStatus;
  /** When the request entered "searching". */
  searchStartedAt: Date;
  /** Highest ring pinged so far; 0 before the first ping. */
  currentRing: 0 | Ring;
  /** At least one open offer exists. */
  hasOffer: boolean;
  candidates: LoopCandidate[];
}

export type LoopAction =
  | { kind: "ping"; ring: Ring; orgIds: string[] }
  | { kind: "fail"; reason: "no_suppliers" | "all_declined" | "timed_out" }
  | { kind: "none" };

const MIN = 60_000;

/** The ring the clock says we should be at. */
export function ringDue(searchStartedAt: Date, now: Date): Ring {
  const elapsed = (now.getTime() - searchStartedAt.getTime()) / MIN;
  if (elapsed >= ESCALATE_AFTER_MIN[3]) return 3;
  if (elapsed >= ESCALATE_AFTER_MIN[2]) return 2;
  return 1;
}

/** One step of the loop. Call repeatedly (it is idempotent) until it returns "none". */
export function nextAction(s: LoopState, now: Date): LoopAction {
  if (s.status !== "searching" && s.status !== "offers") return { kind: "none" };
  if (s.candidates.length === 0) return { kind: "fail", reason: "no_suppliers" };

  // Rings that are due: ring 1 always, later rings only while nobody has confirmed.
  const due = s.hasOffer ? Math.max(1, s.currentRing) : ringDue(s.searchStartedAt, now);
  for (let r = 1 as Ring; r <= due; r = (r + 1) as Ring) {
    const fresh = s.candidates.filter((c) => c.ring === r && !c.pingedAt).map((c) => c.orgId);
    if (fresh.length || r > s.currentRing) return { kind: "ping", ring: r, orgIds: fresh };
  }

  if (s.hasOffer) return { kind: "none" };
  const pinged = s.candidates.filter((c) => c.pingedAt);
  const allDeclined = pinged.length > 0 && pinged.every((c) => c.reply === "dont_have");
  const unpinged = s.candidates.some((c) => !c.pingedAt);
  if (allDeclined && !unpinged) return { kind: "fail", reason: "all_declined" };
  const elapsed = (now.getTime() - s.searchStartedAt.getTime()) / MIN;
  if (elapsed >= FAIL_AFTER_MIN) return { kind: "fail", reason: "timed_out" };
  return { kind: "none" };
}

export interface PingInput {
  /** What the buyer needs, e.g. "6205-2RS ball bearing". */
  partLabel: string;
  qty: number;
  /** Buyer's coarse area: never the buyer's name. */
  areaLabel: string;
  urgency: Urgency;
  acceptsEquivalent: boolean;
  /** Short reference the supplier can quote back, e.g. "R7K2". */
  ref: string;
}

/** The message a supplier gets. Plain text so every channel (Telegram, WhatsApp, SMS) can send it. */
export function pingText(p: PingInput): string {
  const urgent = p.urgency === "line_down" ? "🔴 LINE DOWN — " : "";
  const equiv = p.acceptsEquivalent ? " (equivalent brand OK)" : "";
  return [
    `${urgent}Purza request ${p.ref}`,
    `Need: ${p.qty} × ${p.partLabel}${equiv}`,
    `Buyer near: ${p.areaLabel}`,
    "",
    "Reply 1 = Have it · 2 = Don't have",
    "Or confirm brand, quantity and unit price, e.g. SKF 2 pcs ₹450",
    "हाँ = 1 · नहीं = 2",
  ].join("\n");
}

/** Short, readable request reference from an id (no ambiguous letters). */
export function shortRef(id: string): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  let out = "";
  for (let i = 0; i < 4; i++) {
    out += alphabet[(h >>> 0) % alphabet.length];
    h = Math.imul(h, 16777619) ^ (i + 7);
  }
  return out;
}
