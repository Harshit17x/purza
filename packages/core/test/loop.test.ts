import { describe, expect, it } from "vitest";
import {
  etaMinFor,
  generateOtp,
  nextAction,
  parseSupplierReply,
  pingText,
  planSimReply,
  scoreOffers,
  seededRng,
  shortRef,
  tierFor,
  type LoopState,
} from "../src";

const t0 = new Date("2026-12-14T08:40:00Z");
const at = (min: number) => new Date(t0.getTime() + min * 60_000);
const base = (over: Partial<LoopState> = {}): LoopState => ({
  status: "searching",
  searchStartedAt: t0,
  currentRing: 0,
  hasOffer: false,
  candidates: [
    { orgId: "a", ring: 1 },
    { orgId: "b", ring: 1 },
    { orgId: "c", ring: 2 },
    { orgId: "d", ring: 3 },
  ],
  ...over,
});

describe("nextAction", () => {
  it("pings ring 1 first", () => {
    expect(nextAction(base(), t0)).toEqual({ kind: "ping", ring: 1, orgIds: ["a", "b"] });
  });

  it("waits while ring 1 is out", () => {
    const s = base({
      currentRing: 1,
      candidates: base().candidates.map((c) => (c.ring === 1 ? { ...c, pingedAt: t0 } : c)),
    });
    expect(nextAction(s, at(4))).toEqual({ kind: "none" });
    expect(nextAction(s, at(5))).toEqual({ kind: "ping", ring: 2, orgIds: ["c"] });
  });

  it("does not escalate once someone has confirmed", () => {
    const s = base({
      currentRing: 1,
      hasOffer: true,
      status: "offers",
      candidates: base().candidates.map((c) => (c.ring === 1 ? { ...c, pingedAt: t0 } : c)),
    });
    expect(nextAction(s, at(12))).toEqual({ kind: "none" });
  });

  it("escalates to an empty ring so the ring number still moves", () => {
    const s = base({
      currentRing: 1,
      candidates: [{ orgId: "a", ring: 1, pingedAt: t0 }],
    });
    expect(nextAction(s, at(6))).toEqual({ kind: "ping", ring: 2, orgIds: [] });
  });

  it("fails when nobody can be asked, everyone said no, or time runs out", () => {
    expect(nextAction(base({ candidates: [] }), t0)).toEqual({
      kind: "fail",
      reason: "no_suppliers",
    });
    const declined = base({
      currentRing: 3,
      candidates: base().candidates.map((c) => ({
        ...c,
        pingedAt: t0,
        reply: "dont_have" as const,
      })),
    });
    expect(nextAction(declined, at(11))).toEqual({ kind: "fail", reason: "all_declined" });
    const silent = base({
      currentRing: 3,
      candidates: base().candidates.map((c) => ({ ...c, pingedAt: t0 })),
    });
    expect(nextAction(silent, at(19))).toEqual({ kind: "none" });
    expect(nextAction(silent, at(20))).toEqual({ kind: "fail", reason: "timed_out" });
  });

  it("ignores requests that are not searching", () => {
    expect(nextAction(base({ status: "accepted" }), at(30))).toEqual({ kind: "none" });
  });
});

describe("parseSupplierReply", () => {
  const cases: [string, ReturnType<typeof parseSupplierReply>][] = [
    ["1", { kind: "have" }],
    ["2", { kind: "dont_have" }],
    ["haan hai", { kind: "have" }],
    ["nahi hai", { kind: "dont_have" }],
    ["नहीं", { kind: "dont_have" }],
    ["हाँ है", { kind: "have" }],
    ["450", { kind: "price", pricePaise: 45000 }],
    ["₹420", { kind: "price", pricePaise: 42000 }],
    ["haan hai ₹380", { kind: "price", pricePaise: 38000 }],
    ["Rs. 395/-", { kind: "price", pricePaise: 39500 }],
    ["NBC brand hai, 360 rs", { kind: "price", pricePaise: 36000, brand: "NBC" }],
    ["2 pcs used 300 rs", { kind: "price", pricePaise: 30000, qty: 2, condition: "used" }],
    ["spare hai, surplus, 280 rs", { kind: "price", pricePaise: 28000, condition: "surplus" }],
    ["kaun?", null],
  ];
  it.each(cases)("%s", (text, want) => {
    expect(parseSupplierReply(text)).toEqual(want);
  });

  it("does not read the part number as a price", () => {
    expect(parseSupplierReply("6205 hai", { designation: "6205-2RS" })).toEqual({ kind: "have" });
    expect(parseSupplierReply("6205-2RS hai 410", { designation: "6205-2RS" })).toEqual({
      kind: "price",
      pricePaise: 41000,
    });
  });
});

describe("offers", () => {
  it("estimates pickup ETA from distance", () => {
    expect(etaMinFor(0)).toBe(10);
    expect(etaMinFor(11_000)).toBe(40);
  });

  it("ranks the fast, cheap, trusted offer first", () => {
    const s = scoreOffers([
      { id: "near", etaMin: 15, pricePaise: 38000, trustScore: 0.8, tier: "exact", replyMin: 1 },
      {
        id: "far",
        etaMin: 70,
        pricePaise: 45000,
        trustScore: 0.6,
        tier: "interchangeable",
        replyMin: 4,
      },
      { id: "noprice", etaMin: 20, trustScore: 0.7, tier: "exact", replyMin: 2 },
    ]);
    expect(s.get("near")!).toBeGreaterThan(s.get("noprice")!);
    expect(s.get("noprice")!).toBeGreaterThan(s.get("far")!);
    for (const v of s.values()) expect(v).toBeLessThanOrEqual(1);
  });

  it("marks another brand as interchangeable", () => {
    expect(tierFor("NBC", "SKF")).toBe("interchangeable");
    expect(tierFor("skf", "SKF")).toBe("exact");
    expect(tierFor(undefined, "SKF")).toBe("exact");
  });
});

describe("helpers", () => {
  it("makes 6-digit OTPs and stable short refs", () => {
    const otp = generateOtp(seededRng(1));
    expect(otp).toMatch(/^\d{6}$/);
    expect(shortRef("req_abc")).toBe(shortRef("req_abc"));
    expect(shortRef("req_abc")).toMatch(/^[A-Z2-9]{4}$/);
  });

  it("writes a ping without the buyer's identity", () => {
    const text = pingText({
      partLabel: "6205-2RS ball bearing",
      qty: 2,
      areaLabel: "Hingna MIDC",
      urgency: "line_down",
      acceptsEquivalent: true,
      ref: "R7K2",
    });
    expect(text).toContain("LINE DOWN");
    expect(text).toContain("2 × 6205-2RS");
    expect(text).toContain("Reply 1");
  });

  it("sim replies are deterministic and parse with the real parser", () => {
    const s = {
      requestId: "req_1",
      orgId: "org_x",
      type: "dealer" as const,
      pHas: 0.6,
      ring: 1 as const,
    };
    expect(planSimReply(s)).toEqual(planSimReply(s));
    expect(planSimReply(s, "no-reply-escalation")).toBeNull();
    for (let i = 0; i < 40; i++) {
      const plan = planSimReply({ ...s, orgId: `org_${i}` });
      if (plan) expect(parseSupplierReply(plan.text)).not.toBeNull();
    }
  });
});
