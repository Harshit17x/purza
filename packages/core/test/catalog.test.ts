import { describe, expect, it } from "vitest";
import { PartFamily } from "@purza/shared";
import {
  BEARING_BASES,
  boreFromCode,
  buildAliasIndex,
  buildCatalog,
  matchBaseline,
  normAlias,
} from "../src";

const catalog = buildCatalog();
const ids = new Set(catalog.parts.map((p) => p.id));
const byId = new Map(catalog.parts.map((p) => [p.id, p]));

describe("catalog", () => {
  it("has unique part ids and valid families", () => {
    expect(ids.size).toBe(catalog.parts.length);
    for (const p of catalog.parts) expect(PartFamily.options).toContain(p.family);
  });

  it("covers 3 series × 21 sizes × 5 closures, 273 belts and 60 seal sizes", () => {
    const count = (f: string) => catalog.parts.filter((p) => p.family === f).length;
    expect(count("ball_bearing")).toBe(3 * 21 * 5);
    expect(count("v_belt")).toBe(61 + 91 + 121);
    expect(count("oil_seal")).toBe(60);
  });

  it("computes bore from the code (00–03 special, then ×5)", () => {
    expect([0, 1, 2, 3, 4, 5, 20].map(boreFromCode)).toEqual([10, 12, 15, 17, 20, 25, 100]);
    expect(byId.get("part_6205_2rs")?.dims).toEqual({ bore: 25, od: 52, width: 15 });
    expect(byId.get("part_6304_2rs")?.dims).toEqual({ bore: 20, od: 52, width: 15 });
    expect(byId.get("part_6310_zz")?.dims).toEqual({ bore: 50, od: 110, width: 27 });
  });

  it("never maps one alias key to two parts, and every alias/xref points at a real part", () => {
    expect(() => buildAliasIndex(catalog.aliases)).not.toThrow();
    for (const a of catalog.aliases) expect(ids.has(a.partId)).toBe(true);
    for (const x of catalog.xrefs) {
      expect(ids.has(x.partId) && ids.has(x.equivPartId)).toBe(true);
      expect(x.partId).not.toBe(x.equivPartId);
    }
  });

  it("keeps 6205-2RS and 6205-ZZ distinct, linked only as substitutes", () => {
    const index = buildAliasIndex(catalog.aliases);
    expect(index.get(normAlias("6205-2RS1"))).toBe("part_6205_2rs");
    expect(index.get(normAlias("6205 DDU"))).toBe("part_6205_2rs");
    expect(index.get(normAlias("6205ZZ"))).toBe("part_6205_zz");
    expect(index.get("6205")).toBeUndefined();
    const x = catalog.xrefs.find(
      (r) => r.partId === "part_6205_2rs" && r.equivPartId === "part_6205_zz",
    );
    expect(x?.tier).toBe("substitute");
  });

  it("includes every part id the mock fixtures reference", () => {
    for (const id of [
      "part_6205_2rs",
      "part_6310_zz",
      "part_vbelt_a38",
      "part_vbelt_b52",
      "part_seal_35x52x7",
      "part_seal_40x62x8",
    ]) {
      expect(ids.has(id), id).toBe(true);
    }
    expect(BEARING_BASES).toContain("6020");
  });

  it("normalises like the SQL column: strip non-ASCII-alnum first, then upper-case", () => {
    expect(normAlias("6205-2rs1 / c3")).toBe("62052RS1C3");
    expect(normAlias("straße 6205")).toBe("STRAE6205");
  });
});

describe("baseline matcher", () => {
  const index = buildAliasIndex(catalog.aliases);
  it("matches spaced and hyphenated forms, asks on a bare number, rejects noise", () => {
    expect(matchBaseline("SKF 6205 2rs bearing 2 pcs", index)).toMatchObject({
      kind: "match",
      partId: "part_6205_2rs",
    });
    expect(matchBaseline("Fenner A-38 belt", index)).toMatchObject({
      kind: "match",
      partId: "part_vbelt_a38",
    });
    expect(matchBaseline("oil seal 35 x 52 x 7", index)).toMatchObject({
      kind: "match",
      partId: "part_seal_35x52x7",
    });
    expect(matchBaseline("6205 bearing chahiye", index)).toEqual({ kind: "ask", base: "6205" });
    expect(matchBaseline("phone 9876543210", index)).toEqual({ kind: "none" });
  });
});
