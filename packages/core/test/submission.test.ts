import { describe, expect, it } from "vitest";
import {
  buildCatalog,
  buildNormaliser,
  buildCanonicalMatcher,
  parseText,
  resolveAnswer,
  parseTable,
  parseSupplierReply,
} from "../src";
const catalog = buildCatalog(),
  normaliser = buildNormaliser(catalog);
const deps = { normaliser, canonical: buildCanonicalMatcher(catalog, normaliser) };
describe("breakdown regression cases", () => {
  it.each(["no stock, last price ₹420", "nahi hai ₹450", "sold out ₹220"])("declines %s", (text) =>
    expect(parseSupplierReply(text)).toEqual({ kind: "dont_have" }),
  );
  it("requires clarification for a different seal", () =>
    expect(parseSupplierReply("SKF 6205-ZZ hai ₹310", { designation: "6205-2RS" })).toBeNull());
  it("preserves paise", () => expect(parseSupplierReply("450.50")?.pricePaise).toBe(45050));
  it.each([
    ["६२०५ 2RS बेअरिंग पाहिजे २ नग", 2],
    ["6205 2RS x 4 Hingna", 4],
    ["35 x 52 x 7 oil seal", 1],
    ["6205 2RS 2 pcs, no used", 2],
    ["6205 2RS equivalent chalega", 1],
  ] as const)("reads %s", async (text, qty) =>
    expect((await parseText(text, deps)).parsed).toMatchObject({ qty, acceptsUsed: false }),
  );
  it("keeps separate quantities", async () => {
    const text = "6205 zz 2 nos and A38 belt 1 pc";
    const r = await parseText(text, deps);
    expect(r.question?.choices).toHaveLength(2);
    expect((await resolveAnswer(r.question!, "2", text, deps)).parsed).toMatchObject({
      qty: 1,
      family: "v_belt",
    });
  });
  it.each(["-2", "1-2", "2 boxes x 5", "1.5"])("holds quantity %s for review", (qty) => {
    const [row] = parseTable(["Item", "Qty"], [["6205 2RS", qty]], normaliser).rows;
    expect(row).toMatchObject({ qty: null, needsReview: true });
    expect(row?.rawText).toContain(qty);
  });
});
