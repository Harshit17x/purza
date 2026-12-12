import { z } from "zod";
import { ClusterId, Id, IsoDateTime, Lat, Lon, Metres, Paise, Unit01 } from "./primitives";

/**
 * The Purza domain contract (CLAUDE.md §6). Source of truth: this file.
 * Any change: update docs/CONTRACT.md and bump CONTRACT_VERSION (semver: additive optional = minor,
 * anything that can break a consumer = major).
 */
export const CONTRACT_VERSION = "1.0.0";

// ─── Enums ──────────────────────────────────────────────────────────────────

export const PartFamily = z.enum([
  "ball_bearing",
  "roller_bearing",
  "v_belt",
  "timing_belt",
  "oil_seal",
  "o_ring",
  "prox_sensor",
  "solenoid_valve",
  "contactor",
  "other",
]);
export type PartFamily = z.infer<typeof PartFamily>;

export const EquivTier = z.enum(["exact", "interchangeable", "substitute"]);
export type EquivTier = z.infer<typeof EquivTier>;

export const OrgType = z.enum(["factory", "dealer", "repair_shop", "runner"]);
export type OrgType = z.infer<typeof OrgType>;

export const StockSource = z.enum([
  "confirmed_reply",
  "spreadsheet",
  "paper_photo",
  "voice",
  "history",
]);
export type StockSource = z.infer<typeof StockSource>;

export const Urgency = z.enum(["line_down", "today", "this_week"]);
export type Urgency = z.infer<typeof Urgency>;

/** Orchestrator states, in order. `failed` is terminal from any state. */
export const RequestStatus = z.enum([
  "parsing",
  "needs_info",
  "searching",
  "offers",
  "accepted",
  "fulfilling",
  "done",
  "failed",
]);
export type RequestStatus = z.infer<typeof RequestStatus>;

export const SignalKind = z.enum([
  "fresh_stock",
  "old_stock",
  "category_prior",
  "fleet_graph",
  "reply_history",
  "purchase_history",
]);
export type SignalKind = z.infer<typeof SignalKind>;

export const CandidateReply = z.enum(["have", "dont_have", "price", "no_reply"]);
export type CandidateReply = z.infer<typeof CandidateReply>;

export const Ring = z.union([z.literal(1), z.literal(2), z.literal(3)]);
export type Ring = z.infer<typeof Ring>;

export const PartCondition = z.enum(["new", "surplus", "used", "refurb"]);
export type PartCondition = z.infer<typeof PartCondition>;

export const OfferStatus = z.enum(["open", "accepted", "released"]);
export type OfferStatus = z.infer<typeof OfferStatus>;

export const FulfilmentMode = z.enum(["pickup", "rider", "loan"]);
export type FulfilmentMode = z.infer<typeof FulfilmentMode>;

export const FulfilmentStatus = z.enum(["assigned", "picked", "delivered"]);
export type FulfilmentStatus = z.infer<typeof FulfilmentStatus>;

// ─── Shared shapes ──────────────────────────────────────────────────────────

export const GeoPoint = z.object({ clusterId: ClusterId, lat: Lat, lon: Lon });
export type GeoPoint = z.infer<typeof GeoPoint>;

/** What a buyer sees of a supplier before acceptance. Never a name, phone or exact address. */
export const OrgMasked = z.object({
  type: OrgType,
  /** Coarse area, e.g. "Hingna MIDC, Sector C". */
  areaLabel: z.string().min(1),
  /** Road distance from the buyer. */
  distanceM: Metres,
});
export type OrgMasked = z.infer<typeof OrgMasked>;

/** Revealed only on an accepted offer (v_offers_masked enforces this in the DB). */
export const OrgRevealed = z.object({
  name: z.string().min(1),
  addressLabel: z.string().min(1),
  gstin: z.string().optional(),
  /** How the two sides talk: Purza introduces them on the channel; raw phone numbers are never stored. */
  contactVia: z.enum(["whatsapp", "telegram", "sim"]),
});
export type OrgRevealed = z.infer<typeof OrgRevealed>;

export const Trust = z.object({
  /** 0–1. The UI may render as stars (score × 5). */
  score: Unit01,
  /** Count of completed handovers. */
  fills: z.number().int().nonnegative(),
  gstVerified: z.boolean(),
});
export type Trust = z.infer<typeof Trust>;

// ─── PartRequest ────────────────────────────────────────────────────────────

export const RawInput = z
  .object({
    kind: z.enum(["text", "voice", "photo"]),
    /** The message text; for voice, the transcript once available. */
    text: z.string().optional(),
    /** Signed storage URL (7-day lifecycle). Required for voice and photo. */
    mediaUrl: z.url().optional(),
  })
  .superRefine((raw, ctx) => {
    if (raw.kind === "text" && !raw.text?.trim()) {
      ctx.addIssue({ code: "custom", path: ["text"], message: "text input needs text" });
    }
    if (raw.kind !== "text" && !raw.mediaUrl) {
      ctx.addIssue({
        code: "custom",
        path: ["mediaUrl"],
        message: `${raw.kind} input needs mediaUrl`,
      });
    }
  });
export type RawInput = z.infer<typeof RawInput>;

/**
 * A clarifying question to the buyer. With `choices`, the buyer replies with the number ("1"…"n") or the
 * label; channels render them as "1 Yes / 2 No" and the phone simulator as quick-reply buttons.
 * Without `choices`, the answer is free text (e.g. a measurement).
 */
export const MissingQuestion = z.object({
  id: Id,
  text: z.string().min(1),
  choices: z.array(z.string().min(1)).min(2).max(9).optional(),
});
export type MissingQuestion = z.infer<typeof MissingQuestion>;

export const ParsedPart = z.object({
  family: PartFamily,
  /** Normalised designation, e.g. "6205-2RS". */
  designation: z.string().optional(),
  canonicalPartId: Id.optional(),
  /** Dimensions in mm by name, e.g. { bore: 25, od: 52, width: 15 }. */
  dims: z.record(z.string(), z.number().positive()).optional(),
  qty: z.number().int().positive(),
  acceptsEquivalent: z.boolean(),
  acceptsUsed: z.boolean(),
  brandPref: z.string().optional(),
});
export type ParsedPart = z.infer<typeof ParsedPart>;

export const PartRequest = z
  .object({
    id: Id,
    buyerOrgId: Id,
    raw: RawInput,
    /** null only while status is "parsing". */
    parsed: ParsedPart.nullable(),
    urgency: Urgency,
    downtimeCostPerHrPaise: Paise.optional(),
    location: GeoPoint,
    confidence: Unit01,
    /** The question being asked this round: at most one at a time. */
    missingQuestions: z.array(MissingQuestion).max(1),
    status: RequestStatus,
    createdAt: IsoDateTime,
  })
  .superRefine((r, ctx) => {
    if (r.status !== "parsing" && r.parsed === null) {
      ctx.addIssue({
        code: "custom",
        path: ["parsed"],
        message: "parsed may be null only while parsing",
      });
    }
    if (r.status === "needs_info" && r.missingQuestions.length === 0) {
      ctx.addIssue({
        code: "custom",
        path: ["missingQuestions"],
        message: "needs_info requires a question",
      });
    }
  });
export type PartRequest = z.infer<typeof PartRequest>;

// ─── Candidate ──────────────────────────────────────────────────────────────

export const Reason = z.object({
  signal: SignalKind,
  /** Human-readable, e.g. "Register photo, 21 days ago". */
  label: z.string().min(1),
  /** This signal's contribution wᵢ·sᵢ to pHas, 0–1. */
  weight: Unit01,
});
export type Reason = z.infer<typeof Reason>;

export const Candidate = z.object({
  requestId: Id,
  /** Opaque; join to /api/orgs for approximate map position. */
  orgId: Id,
  orgMasked: OrgMasked,
  /** Probability the org has the part: 1 − Π(1 − wᵢ·sᵢ). */
  pHas: Unit01,
  reasons: z.array(Reason),
  ring: Ring,
  pingedAt: IsoDateTime.optional(),
  repliedAt: IsoDateTime.optional(),
  reply: CandidateReply.optional(),
});
export type Candidate = z.infer<typeof Candidate>;

// ─── Offer ──────────────────────────────────────────────────────────────────

export const Offer = z
  .object({
    id: Id,
    requestId: Id,
    orgId: Id,
    orgMasked: OrgMasked,
    /** Present only when status is "accepted". */
    orgRevealed: OrgRevealed.optional(),
    partTier: EquivTier,
    /** What is actually offered, e.g. "NBC 6205-2RS". */
    partLabel: z.string().min(1),
    qty: z.number().int().positive(),
    /** Per unit. Absent when the supplier confirmed stock but not price. */
    pricePaise: Paise.optional(),
    condition: PartCondition,
    etaMin: z.number().int().nonnegative(),
    trust: Trust,
    proofPhotoUrl: z.url().optional(),
    /** 0.35·speed + 0.25·priceFit + 0.20·trust + 0.15·tier + 0.05·freshness, 0–1. */
    score: Unit01,
    status: OfferStatus,
  })
  .superRefine((o, ctx) => {
    if (o.orgRevealed && o.status !== "accepted") {
      ctx.addIssue({
        code: "custom",
        path: ["orgRevealed"],
        message: "identity is revealed only on accept",
      });
    }
  });
export type Offer = z.infer<typeof Offer>;

// ─── Fulfilment ─────────────────────────────────────────────────────────────

export const TrackPoint = z.object({ lat: Lat, lon: Lon, at: IsoDateTime });
export type TrackPoint = z.infer<typeof TrackPoint>;

export const Fulfilment = z.object({
  offerId: Id,
  /** Added beyond §6 so fulfilment events can be routed to request:{id} without a lookup. */
  requestId: Id,
  mode: FulfilmentMode,
  etaMin: z.number().int().nonnegative(),
  /** Always true: handover needs a 6-digit OTP (stored hashed; never in this payload). */
  otpRequired: z.literal(true),
  status: FulfilmentStatus,
  track: z.array(TrackPoint).optional(),
});
export type Fulfilment = z.infer<typeof Fulfilment>;
