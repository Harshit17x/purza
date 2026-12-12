import { describe, expect, expectTypeOf, it } from "vitest";
import {
  CHANNELS,
  EVENT_TYPES,
  IngestRow,
  Offer,
  PartRequest,
  PurzaEvent,
  RawInput,
  type PurzaEventType,
} from "../src";

const baseRequest = {
  id: "req_1",
  buyerOrgId: "org_b",
  raw: { kind: "text", text: "6205 2rs 2 pcs" },
  parsed: { family: "ball_bearing", qty: 2, acceptsEquivalent: true, acceptsUsed: false },
  urgency: "line_down",
  location: { clusterId: "hingna_midc", lat: 21.09, lon: 78.97 },
  confidence: 0.9,
  missingQuestions: [],
  status: "searching",
  createdAt: "2026-12-15T04:30:00Z",
} as const;

const baseOffer = {
  id: "off_1",
  requestId: "req_1",
  orgId: "org_s",
  orgMasked: { type: "dealer", areaLabel: "Hingna MIDC", distanceM: 3100 },
  partTier: "exact",
  partLabel: "SKF 6205-2RS",
  qty: 2,
  condition: "new",
  etaMin: 20,
  trust: { score: 0.9, fills: 3, gstVerified: true },
  score: 0.8,
  status: "open",
} as const;

describe("RawInput", () => {
  it("requires text for text input and mediaUrl for media", () => {
    expect(RawInput.safeParse({ kind: "text", text: "  " }).success).toBe(false);
    expect(RawInput.safeParse({ kind: "photo" }).success).toBe(false);
    expect(RawInput.safeParse({ kind: "voice", mediaUrl: "https://x.test/a.ogg" }).success).toBe(
      true,
    );
  });
});

describe("PartRequest", () => {
  it("accepts a valid request", () => {
    expect(PartRequest.safeParse(baseRequest).success).toBe(true);
  });

  it("allows parsed = null only while parsing", () => {
    expect(PartRequest.safeParse({ ...baseRequest, parsed: null, status: "parsing" }).success).toBe(
      true,
    );
    expect(PartRequest.safeParse({ ...baseRequest, parsed: null }).success).toBe(false);
  });

  it("needs a question when status is needs_info", () => {
    expect(PartRequest.safeParse({ ...baseRequest, status: "needs_info" }).success).toBe(false);
    expect(
      PartRequest.safeParse({
        ...baseRequest,
        status: "needs_info",
        missingQuestions: [{ id: "q1", text: "Shaft diameter 25 mm?", choices: ["Yes", "No"] }],
      }).success,
    ).toBe(true);
  });

  it("asks at most one question, with 2–9 choices or none", () => {
    const q = { id: "q1", text: "Bore size?" };
    const withQ = (missingQuestions: unknown) =>
      PartRequest.safeParse({ ...baseRequest, status: "needs_info", missingQuestions }).success;
    expect(withQ([q])).toBe(true);
    expect(withQ([q, { ...q, id: "q2" }])).toBe(false);
    expect(withQ([{ ...q, choices: ["Only one"] }])).toBe(false);
    expect(withQ(["Bore size? 1 Yes / 2 No"])).toBe(false);
  });

  it("rejects non-UTC timestamps, fractional qty and out-of-range confidence", () => {
    expect(
      PartRequest.safeParse({ ...baseRequest, createdAt: "2026-12-15T10:00:00+05:30" }).success,
    ).toBe(false);
    expect(
      PartRequest.safeParse({ ...baseRequest, parsed: { ...baseRequest.parsed, qty: 1.5 } })
        .success,
    ).toBe(false);
    expect(PartRequest.safeParse({ ...baseRequest, confidence: 1.2 }).success).toBe(false);
  });
});

describe("Offer", () => {
  it("never carries orgRevealed unless accepted", () => {
    const revealed = { name: "Demo Co", addressLabel: "Plot 1", contactVia: "sim" } as const;
    expect(Offer.safeParse({ ...baseOffer, orgRevealed: revealed }).success).toBe(false);
    expect(
      Offer.safeParse({ ...baseOffer, status: "accepted", orgRevealed: revealed }).success,
    ).toBe(true);
  });

  it("rejects fractional paise", () => {
    expect(Offer.safeParse({ ...baseOffer, pricePaise: 380.5 }).success).toBe(false);
  });
});

describe("IngestRow", () => {
  it("forces needsReview below the 0.8 threshold", () => {
    const row = {
      rowId: "r",
      rawText: "63?0",
      partGuess: null,
      qty: 2,
      unit: "pcs",
      confidence: 0.79,
    };
    expect(IngestRow.safeParse({ ...row, needsReview: false }).success).toBe(false);
    expect(IngestRow.safeParse({ ...row, needsReview: true }).success).toBe(true);
    expect(IngestRow.safeParse({ ...row, confidence: 0.8, needsReview: false }).success).toBe(true);
  });
});

describe("PurzaEvent", () => {
  it("lists every event type exactly once", () => {
    expectTypeOf<(typeof EVENT_TYPES)[number]>().toEqualTypeOf<PurzaEventType>();
    expect(new Set(EVENT_TYPES).size).toBe(EVENT_TYPES.length);
  });

  it("requires requestId on request-scoped events and null on kpi.updated", () => {
    const ev = {
      type: "offer.created",
      ts: "2026-12-15T04:34:00Z",
      requestId: "req_1",
      payload: baseOffer,
    };
    expect(PurzaEvent.safeParse(ev).success).toBe(true);
    expect(PurzaEvent.safeParse({ ...ev, requestId: null }).success).toBe(false);
  });

  it("rejects a payload that does not match its type", () => {
    const ev = {
      type: "offer.created",
      ts: "2026-12-15T04:34:00Z",
      requestId: "req_1",
      payload: baseRequest,
    };
    expect(PurzaEvent.safeParse(ev).success).toBe(false);
  });
});

describe("CHANNELS", () => {
  it("names channels as documented", () => {
    expect(CHANNELS.controlRoom).toBe("control-room");
    expect(CHANNELS.request("req_1")).toBe("request:req_1");
  });
});

describe("PurzaEvent types", () => {
  it("types requestId precisely per event", () => {
    expectTypeOf<
      Extract<PurzaEvent, { type: "offer.created" }>["requestId"]
    >().toEqualTypeOf<string>();
    expectTypeOf<Extract<PurzaEvent, { type: "kpi.updated" }>["requestId"]>().toEqualTypeOf<null>();
  });
});
