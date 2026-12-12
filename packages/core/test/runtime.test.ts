import { describe, expect, it } from "vitest";
import { err, fixedClock, ok, seededRng } from "../src";

describe("seededRng", () => {
  it("is reproducible for the same seed", () => {
    const a = seededRng(42);
    const b = seededRng(42);
    const xs = Array.from({ length: 5 }, () => a());
    expect(Array.from({ length: 5 }, () => b())).toEqual(xs);
  });

  it("stays in [0, 1)", () => {
    const r = seededRng(7);
    for (let i = 0; i < 10_000; i++) {
      const x = r();
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThan(1);
    }
  });
});

describe("fixedClock", () => {
  it("always returns the same instant, as a fresh Date", () => {
    const c = fixedClock("2026-12-12T10:00:00Z");
    const d = c.now();
    d.setFullYear(2000);
    expect(c.now().toISOString()).toBe("2026-12-12T10:00:00.000Z");
  });
});

describe("Result", () => {
  it("narrows on ok", () => {
    const r = Math.random() > 2 ? err({ code: "internal" as const, message: "x" }) : ok(1);
    expect(r.ok && r.value).toBe(1);
  });
});
