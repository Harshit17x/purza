import { describe, expect, it } from "vitest";
import { KpiSnapshot } from "@purza/shared";
import { computeKpis, median, type KpiRequestRow } from "../src";

const now = new Date("2026-12-14T12:00:00Z");
const t = (min: number) => new Date(now.getTime() - min * 60_000);
const req = (id: string, over: Partial<KpiRequestRow>): KpiRequestRow => ({
  id,
  createdAt: t(60),
  basis: "measured",
  clockSpeed: 1,
  ...over,
});

describe("kpis", () => {
  it("median", () => {
    expect(median([])).toBeNull();
    expect(median([3, 1, 2])).toBe(2);
    expect(median([4, 1, 2, 3])).toBe(2.5);
  });

  it("computes the snapshot from timestamps and validates against the contract", () => {
    const snap = computeKpis({
      window: "24h",
      now,
      requests: [
        req("a", {
          createdAt: t(60),
          firstPing: t(60),
          firstConfirm: t(55),
          accepted: t(50),
          delivered: t(20),
        }),
        req("b", { createdAt: t(120), firstPing: t(120), firstConfirm: t(110) }),
        req("c", { createdAt: t(30), firstPing: t(30) }),
        req("old", { createdAt: t(60 * 48), firstPing: t(60 * 48), firstConfirm: t(60 * 48 - 1) }),
      ],
      candidates: [
        { requestId: "a", pingedAt: t(60), repliedAt: t(58) },
        { requestId: "a", pingedAt: t(60) },
        { requestId: "b", pingedAt: t(120), repliedAt: t(116) },
        { requestId: "c", pingedAt: t(30) },
      ],
      stockAgesDays: [2, 10, 30],
    });
    KpiSnapshot.parse(snap);
    const m = snap.metrics;
    expect(m.ttfc).toMatchObject({ value: 450, n: 2, basis: "measured", target: 600 }); // 5 and 10 min
    expect(m.partInHand).toMatchObject({ value: 40, n: 1 });
    expect(m.matchRate).toMatchObject({ value: 0.667, n: 3 });
    expect(m.responseRate).toMatchObject({ value: 0.5, n: 4 });
    expect(m.medianReply).toMatchObject({ value: 180, n: 2 }); // 2 and 4 min
    expect(m.freshness).toMatchObject({ value: 10, n: 3 });
    expect(m.ttfc.series.length).toBe(2);
  });

  it("scales simulated runs to scenario time and never mixes them with measured data", () => {
    const sim = req("s", {
      basis: "simulated",
      clockSpeed: 10,
      firstPing: t(60),
      firstConfirm: new Date(t(60).getTime() + 30_000),
    });
    const only = computeKpis({
      window: "24h",
      now,
      requests: [sim],
      candidates: [],
      stockAgesDays: [],
    });
    expect(only.metrics.ttfc).toMatchObject({ value: 300, basis: "simulated" });
    const mixed = computeKpis({
      window: "24h",
      now,
      requests: [sim, req("m", { firstPing: t(60) })],
      candidates: [],
      stockAgesDays: [],
    });
    expect(mixed.metrics.ttfc).toMatchObject({ value: null, n: 0, basis: "measured" });
  });

  it("is empty, not zero, when there is no data", () => {
    const snap = computeKpis({
      window: "1h",
      now,
      requests: [],
      candidates: [],
      stockAgesDays: [],
    });
    for (const m of Object.values(snap.metrics)) expect(m).toMatchObject({ value: null, n: 0 });
  });
});
