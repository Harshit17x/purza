import { describe, expect, it } from "vitest";
import {
  buildCanonicalMatcher,
  buildCatalog,
  buildNormaliser,
  parseQty,
  parseUrgency,
  preprocess,
} from "../src";

const catalog = buildCatalog();
const n = buildNormaliser(catalog);
const id = (text: string) => {
  const d = n.parse(text);
  return d.kind === "match" ? d.partId : d.kind === "ask" ? `ASK ${d.base}` : "NONE";
};

describe("preprocess", () => {
  it("converts Devanagari digits, O-for-zero and spaced digits", () => {
    expect(preprocess("६२०५")).toBe("6205");
    expect(preprocess("62O5 2rs")).toBe("6205 2RS");
    expect(preprocess("6 2 0 5 2RS")).toBe("62052RS");
  });
});

describe("bearings", () => {
  it("applies the bore-code rule: 00–03 are 10/12/15/17 mm, 04 up is code × 5", () => {
    expect(n.part("part_6000_open")!.dims.bore).toBe(10);
    expect(n.part("part_6203_open")!.dims.bore).toBe(17);
    expect(n.part("part_6204_open")!.dims.bore).toBe(20);
    expect(n.part("part_6310_open")!.dims.bore).toBe(50);
  });
  it("reads every closure family, brand suffixes included", () => {
    expect(id("6205 DDU")).toBe("part_6205_2rs");
    expect(id("6205-2Z")).toBe("part_6205_zz");
    expect(id("6205 RS1")).toBe("part_6205_rs");
    expect(id("6205 ZR")).toBe("part_6205_z");
    expect(id("6205 open")).toBe("part_6205_open");
  });
  it("asks instead of guessing: bare number, two closures, unreadable suffix", () => {
    expect(n.parse("6205 bearing")).toMatchObject({ kind: "ask", base: "6205", reason: "closure" });
    expect(id("6205 2RS ya ZZ")).toBe("ASK 6205");
    expect(n.parse("6205 2RD")).toMatchObject({ kind: "ask", reason: "unreadable_suffix" });
  });
  it("finds a bearing from its dimensions and asks for the closure", () => {
    expect(n.parse("25x52x15 bearing")).toMatchObject({
      kind: "ask",
      base: "6205",
      reason: "dims_only",
    });
  });
  it("rejects look-alikes from other bearing types", () => {
    for (const t of ["UC205", "22205", "NU205", "6905 2RS", "62/22", "phone 9876543210"]) {
      expect(id(t)).toBe("NONE");
    }
  });
});

describe("belts and seals", () => {
  it("reads section + inches, words, and mm forms", () => {
    expect(id("b 52")).toBe("part_vbelt_b52");
    expect(id("38 inch A belt")).toBe("part_vbelt_a38");
    expect(id("13x965 belt")).toBe("part_vbelt_a38");
  });
  it("leaves wedge, cogged and timing belts alone", () => {
    for (const t of ["SPA 1000 belt", "AX38", "timing belt HTD 8M 1200"])
      expect(id(t)).toBe("NONE");
  });
  it("matches seals by size and asks for a missing width", () => {
    expect(id("35*52*7 oil seal")).toBe("part_seal_35x52x7");
    expect(n.parse("oil seal 35x52")).toMatchObject({
      kind: "ask",
      base: "35x52",
      reason: "missing_width",
    });
    expect(id("seal 35x52x9")).toBe("NONE");
  });
});

describe("units and urgency", () => {
  it("reads pcs/nos/set and Hindi numbers, ignoring designation digits", () => {
    expect(parseQty("SKF 6205 2rs bearing 2 pcs")).toMatchObject({ qty: 2, unit: "pcs" });
    expect(parseQty("6206 2rs 4 nos")).toMatchObject({ qty: 4 });
    expect(parseQty("A38 belt matched set of 3")).toMatchObject({ qty: 3 });
    expect(parseQty("6203 2RS ka bearing do")).toMatchObject({ qty: 2 });
    expect(parseQty("6205 2RS")).toMatchObject({ qty: 1, stated: false });
    expect(parseQty("V belt 5 mtr")).toMatchObject({ qty: 5, unit: "mtr" });
  });
  it("detects a stopped line", () => {
    expect(parseUrgency("line band hai")).toBe("line_down");
    expect(parseUrgency("urgent")).toBe("today");
    expect(parseUrgency("6205")).toBeUndefined();
  });
});

describe("matchCanonical", () => {
  const m = buildCanonicalMatcher(catalog, n, async (designation) =>
    designation === "6205-2RSX"
      ? { partId: "part_6205_2rs", similarity: 0.7, via: "trigram" }
      : null,
  );
  it("goes alias → dims → fuzzy, in that order", async () => {
    expect(await m.match({ family: "ball_bearing", designation: "6205-2RS1" })).toMatchObject({
      partId: "part_6205_2rs",
      tier: "exact",
      via: "alias",
    });
    expect(await m.match({ family: "oil_seal", dims: { id: 35, od: 52, width: 7 } })).toMatchObject(
      {
        partId: "part_seal_35x52x7",
        via: "dims",
      },
    );
    expect(await m.match({ family: "ball_bearing", designation: "6205-2RSX" })).toMatchObject({
      via: "trigram",
      confidence: 0.56,
    });
  });
  it("offers a width substitute with the difference named, never a different bore", async () => {
    expect(await m.match({ family: "oil_seal", dims: { id: 35, od: 52, width: 9 } })).toEqual({
      partId: "part_seal_35x52x7",
      tier: "substitute",
      confidence: 0.5,
      diffAttrs: ["width"],
      via: "dims",
    });
    expect(await m.match({ family: "oil_seal", dims: { id: 36, od: 52, width: 7 } })).toBeNull();
  });
  it("cannot pick a bearing closure from dimensions alone", async () => {
    expect(
      await m.match({ family: "ball_bearing", dims: { bore: 25, od: 52, width: 15 } }),
    ).toBeNull();
  });
  it("ignores an alias of another family", async () => {
    expect(await m.match({ family: "oil_seal", designation: "A38" })).toBeNull();
  });
});
