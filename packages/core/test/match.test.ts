import { describe, expect, it } from "vitest";
import { Candidate } from "@purza/shared";
import {
  decay,
  noisyOr,
  rankCandidates,
  ringFor,
  roadDistanceM,
  seededRng,
  signalsFor,
  type MatchQuery,
  type OrgFacts,
} from "../src";

const NOW = new Date("2026-12-14T10:00:00Z");
const daysAgo = (d: number) => new Date(NOW.getTime() - d * 86_400_000);
const q: MatchQuery = {
  requestId: "req_t",
  family: "ball_bearing",
  clusterId: "hingna",
  lat: 21.09,
  lon: 78.97,
  now: NOW,
};

const org = (o: Partial<OrgFacts> & { orgId: string }): OrgFacts => ({
  type: "dealer",
  areaLabel: "Hingna MIDC",
  clusterId: "hingna",
  lat: 21.095,
  lon: 78.975,
  families: [],
  stock: [],
  fleet: [],
  replies: { asked: 0, had: 0 },
  suppliedBefore: 0,
  recentTopSlots: 0,
  ...o,
});

describe("decay", () => {
  it("is 1 at day 0, e⁻¹ at one half-life, and never negative", () => {
    expect(decay(0, 60)).toBe(1);
    expect(decay(60, 60)).toBeCloseTo(Math.exp(-1));
    expect(decay(-5, 60)).toBe(1);
    expect(decay(1e6, 45)).toBeGreaterThanOrEqual(0);
  });
  it("makes old stock count for less than fresh stock", () => {
    const stock = (days: number) =>
      signalsFor(
        org({
          orgId: "o",
          stock: [
            {
              partLabel: "6205-2RS",
              tier: "exact",
              source: "paper_photo",
              confidence: 0.9,
              confirmedAt: daysAgo(days),
            },
          ],
        }),
        q,
      )[0]!;
    expect(stock(2)).toMatchObject({ signal: "fresh_stock", label: "Register photo, 2 days ago" });
    expect(stock(21)).toMatchObject({ signal: "old_stock", label: "Register photo, 21 days ago" });
    expect(stock(21).weight).toBeGreaterThan(stock(120).weight);
    expect(stock(2).weight).toBeGreaterThan(stock(21).weight);
  });
});

describe("reply history", () => {
  it("adds evidence for past yeses and none for a shop that never had it", () => {
    const yes = signalsFor(org({ orgId: "y", replies: { asked: 4, had: 3 } }), q);
    expect(yes).toEqual([
      { signal: "reply_history", label: "Had it 3 of 4 times when asked", weight: 0.3 },
    ]);
    expect(signalsFor(org({ orgId: "n", replies: { asked: 3, had: 0 } }), q)).toEqual([]);
  });
});

describe("noisyOr", () => {
  it("stays within [0, 1], is 0 with no evidence and grows with each signal", () => {
    const rng = seededRng(7);
    for (let i = 0; i < 500; i++) {
      const ws = Array.from({ length: 1 + Math.floor(rng() * 6) }, () => rng() * 1.5 - 0.2);
      const p = noisyOr(ws);
      expect(p).toBeGreaterThanOrEqual(0);
      expect(p).toBeLessThanOrEqual(1);
      expect(noisyOr([...ws, 0.3])).toBeGreaterThanOrEqual(p);
    }
    expect(noisyOr([])).toBe(0);
    expect(noisyOr([0.5, 0.5])).toBeCloseTo(0.75);
    expect(noisyOr([1, 0.2])).toBe(1);
  });
});

describe("rings", () => {
  it("needs both ≤ 5 km and the same cluster for ring 1", () => {
    expect(ringFor(4_000, true)).toBe(1);
    expect(ringFor(4_000, false)).toBe(2);
    expect(ringFor(5_001, true)).toBe(2);
    expect(ringFor(25_000, false)).toBe(2);
    expect(ringFor(25_001, true)).toBe(3);
  });
  it("estimates road distance as straight line × 1.3, rounded to 100 m", () => {
    const d = roadDistanceM({ lat: 21.09, lon: 78.97 }, { lat: 21.18, lon: 79.07 });
    expect(d % 100).toBe(0);
    expect(d).toBeGreaterThan(18_000);
    expect(d).toBeLessThan(25_000);
  });
});

describe("rankCandidates", () => {
  it("returns contract-valid candidates with reasons, best first", () => {
    const orgs = [
      org({
        orgId: "a",
        families: ["ball_bearing"],
        stock: [
          {
            partLabel: "6205-2RS",
            tier: "exact",
            source: "confirmed_reply",
            confidence: 0.95,
            confirmedAt: daysAgo(1),
          },
        ],
      }),
      org({ orgId: "b", families: ["ball_bearing"] }),
      org({
        orgId: "c",
        type: "factory",
        fleet: [{ model: "Demo Lathe L-200", machines: 3, qtyPerMachine: 2 }],
      }),
      org({ orgId: "d" }),
    ];
    const ranked = rankCandidates(orgs, q);
    expect(ranked.map((c) => c.orgId)).toEqual(["a", "c", "b"]);
    for (const c of ranked) {
      const { distanceM: _d, rankScore: _r, ...candidate } = c;
      expect(Candidate.safeParse(candidate).success).toBe(true);
    }
    expect(ranked[1]!.reasons[0]!.label).toBe("Runs 3 × Demo Lathe L-200 that use this part");
  });

  it("uses ring 3 only when rings 1–2 are too thin", () => {
    const far = (id: string) =>
      org({ orgId: id, families: ["ball_bearing"], lat: 21.5, lon: 79.6, clusterId: null });
    const near = (id: string) => org({ orgId: id, families: ["ball_bearing"] });
    expect(
      rankCandidates([...["n1", "n2"].map(near), far("f1")], q).some((c) => c.ring === 3),
    ).toBe(true);
    const many = rankCandidates([...["n1", "n2", "n3", "n4", "n5", "n6"].map(near), far("f1")], q);
    expect(many.some((c) => c.ring === 3)).toBe(false);
  });

  it("is fair: across 20 requests no org takes a top-3 slot every time", () => {
    const rng = seededRng(42);
    const orgs = Array.from({ length: 10 }, (_, i) =>
      org({
        orgId: `o${i}`,
        families: ["ball_bearing"],
        lat: 21.09 + rng() * 0.02,
        lon: 78.97 + rng() * 0.02,
      }),
    );
    const topCounts = new Map<string, number>();
    for (let r = 0; r < 20; r++) {
      const ranked = rankCandidates(
        orgs.map((o) => ({ ...o, recentTopSlots: topCounts.get(o.orgId) ?? 0 })),
        { ...q, requestId: `req_${r}` },
      );
      for (const c of ranked.slice(0, 3)) topCounts.set(c.orgId, (topCounts.get(c.orgId) ?? 0) + 1);
    }
    expect(Math.max(...topCounts.values())).toBeLessThan(20);
    expect(topCounts.size).toBeGreaterThan(3);
  });

  it("never lets fairness bury a shop that has confirmed stock", () => {
    const stocked = org({
      orgId: "stocked",
      families: ["ball_bearing"],
      recentTopSlots: 50,
      stock: [
        {
          partLabel: "6205-2RS",
          tier: "exact",
          source: "confirmed_reply",
          confidence: 0.95,
          confirmedAt: daysAgo(1),
        },
      ],
    });
    const others = ["x", "y", "z"].map((id) => org({ orgId: id, families: ["ball_bearing"] }));
    expect(rankCandidates([stocked, ...others], q)[0]!.orgId).toBe("stocked");
  });
});
