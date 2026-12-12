import type { PartRequest } from "@purza/shared";
import { orgId } from "./orgs";
import { buyerLocation, makeCandidate, MEDIA, progress, reason, state } from "./builders";

/** Open requests: parsing, needs_info, searching. Demo data. */

// ── parsing: a Marathi voice note still being transcribed ───────────────────
export const parsing: PartRequest = {
  id: "req_voice_005",
  buyerOrgId: orgId(20),
  raw: { kind: "voice", mediaUrl: `${MEDIA}/voice_005.ogg` },
  parsed: null,
  urgency: "today", // server default until the parser infers urgency
  location: buyerLocation(20),
  confidence: 0,
  missingQuestions: [],
  status: "parsing",
  createdAt: "2026-12-15T04:52:00Z",
};

// ── needs_info: a photo with no readable code → one question with choices ──
export const needsInfo: PartRequest = {
  id: "req_photo_006",
  buyerOrgId: orgId(6),
  raw: {
    kind: "photo",
    mediaUrl: `${MEDIA}/photo_006.jpg`,
    text: "ye wala bearing chahiye, 1 piece",
  },
  parsed: {
    family: "ball_bearing",
    dims: { od: 52, width: 15 },
    qty: 1,
    acceptsEquivalent: true,
    acceptsUsed: false,
  },
  urgency: "today",
  location: buyerLocation(6),
  confidence: 0.55,
  missingQuestions: [
    {
      id: "q_bore_006",
      text: "Couldn't read a code on the photo. Is the shaft hole (bore) 25 mm?",
      choices: ["Yes, 25 mm", "No", "I'll measure and send"],
    },
  ],
  status: "needs_info",
  createdAt: "2026-12-15T04:48:00Z",
};

// ── searching: ring 1 pinged, no replies yet ────────────────────────────────
const searching: PartRequest = {
  id: "req_seal_007",
  buyerOrgId: orgId(25),
  raw: { kind: "text", text: "oil seal 35x52x7 chahiye 4 nos" },
  parsed: {
    family: "oil_seal",
    designation: "35x52x7",
    canonicalPartId: "part_seal_35x52x7",
    dims: { id: 35, od: 52, width: 7 },
    qty: 4,
    acceptsEquivalent: true,
    acceptsUsed: false,
  },
  urgency: "today",
  location: buyerLocation(25),
  confidence: 0.91,
  missingQuestions: [],
  status: "searching",
  createdAt: "2026-12-15T04:45:00Z",
};
export const searchingState = state(searching, {
  candidates: [
    makeCandidate(
      searching,
      21,
      [reason("fresh_stock", "Spreadsheet upload, 9 days ago", 0.55)],
      progress(searching.createdAt, 20),
    ),
    makeCandidate(
      searching,
      23,
      [
        reason("old_stock", "Register photo, 33 days ago", 0.3),
        reason("category_prior", "Repair shop that stocks seals", 0.2),
      ],
      progress(searching.createdAt, 21),
    ),
    makeCandidate(
      searching,
      19,
      [reason("purchase_history", "Bought 35x52x7 seals in September", 0.35)],
      progress(searching.createdAt, 22),
    ),
  ],
});
