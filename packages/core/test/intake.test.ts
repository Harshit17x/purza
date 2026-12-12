import { describe, expect, it, vi } from "vitest";
import { ParsedPart } from "@purza/shared";
import {
  buildCanonicalMatcher,
  buildCatalog,
  buildNormaliser,
  cachedExtractor,
  intake,
  memoryCache,
  parseText,
  resolveAnswer,
  stubExtractor,
  stubPhotoReader,
  stubTranscriber,
  type IntakeDeps,
  type TextExtraction,
} from "../src";

const catalog = buildCatalog();
const normaliser = buildNormaliser(catalog);
const canonical = buildCanonicalMatcher(catalog, normaliser);
const base: IntakeDeps = { normaliser, canonical };
const ext = (e: Partial<TextExtraction>): TextExtraction => ({
  isPartRequest: true,
  family: null,
  designation: null,
  dimsMm: null,
  qty: null,
  brand: null,
  ...e,
});

describe("parseText", () => {
  it("parses the demo message by rules alone", async () => {
    const r = await parseText("SKF 6205 2rs bearing 2 pcs line band hai Hingna", base);
    expect(r).toMatchObject({
      source: "rules",
      question: null,
      urgency: "line_down",
      clusterHint: "hingna",
      parsed: {
        family: "ball_bearing",
        designation: "6205-2RS",
        canonicalPartId: "part_6205_2rs",
        dims: { bore: 25, od: 52, width: 15 },
        qty: 2,
        brandPref: "SKF",
        acceptsEquivalent: true,
        acceptsUsed: false,
      },
    });
    expect(r.confidence).toBeGreaterThanOrEqual(0.9);
    expect(ParsedPart.safeParse(r.parsed).success).toBe(true);
  });

  it("does not call the model when the rules succeed", async () => {
    const text = { id: "spy", extract: vi.fn(async () => null) };
    await parseText("6205 2RS", { ...base, text });
    expect(text.extract).not.toHaveBeenCalled();
  });

  it("asks one numbered question for a bare bearing number", async () => {
    const r = await parseText("6205 bearing chahiye", base);
    expect(r.question).toMatchObject({ id: "q_closure_6205", text: "Which 6205 do you need?" });
    expect(r.question!.choices).toHaveLength(6);
    expect(r.question!.choices![0]).toBe("2RS: sealed both sides (rubber)");
  });

  it("re-checks a model proposal through the rules", async () => {
    const text = stubExtractor({
      "woh motor wala bearing, number 6205 do side rubber": ext({
        family: "ball_bearing",
        designation: "6205-2RS",
        qty: 1,
      }),
    });
    const r = await parseText("woh motor wala bearing, number 6205 do side rubber", {
      ...base,
      text,
    });
    // Rules catch "6205" first and ask, because "do side rubber" is not a closure phrase.
    expect(r.source).toBe("rules");
    const r2 = await parseText("motor wala woh wala chahiye", {
      ...base,
      text: stubExtractor({
        "motor wala woh wala chahiye": ext({ family: "ball_bearing", designation: "6305 ZZ" }),
      }),
    });
    expect(r2).toMatchObject({ source: "llm", parsed: { canonicalPartId: "part_6305_zz" } });
    expect(r2.confidence).toBeLessThan(0.95);
  });

  it("drops a model designation that the catalogue does not know", async () => {
    const text = stubExtractor({
      "kuch bhi": ext({ family: "ball_bearing", designation: "6999-XX" }),
    });
    const r = await parseText("kuch bhi", { ...base, text });
    expect(r.parsed.canonicalPartId).toBeUndefined();
    expect(r.question?.id).toBe("q_designation_ball_bearing");
  });

  it("searches uncatalogued families by category", async () => {
    const text = stubExtractor({
      "contactor 32A 3 pole": ext({ family: "contactor", designation: "32A 3 pole" }),
    });
    const r = await parseText("contactor 32A 3 pole", { ...base, text });
    expect(r).toMatchObject({
      question: null,
      parsed: { family: "contactor", designation: "32A 3 pole" },
    });
  });

  it("survives a failing model", async () => {
    const text = { id: "boom", extract: async () => Promise.reject(new Error("timeout")) };
    const r = await parseText("hello", { ...base, text });
    expect(r).toMatchObject({
      source: "none",
      parsed: { family: "other" },
      question: { id: "q_what_part" },
    });
  });
});

describe("cache", () => {
  it("serves repeats from cache and never calls the model in cache-only mode", async () => {
    const inner = {
      id: "m",
      extract: vi.fn(async () => ext({ family: "v_belt", designation: "A38" })),
    };
    const cache = memoryCache<TextExtraction>();
    const live = cachedExtractor(inner, cache);
    await live.extract("belt wala");
    await live.extract("belt wala");
    expect(inner.extract).toHaveBeenCalledTimes(1);
    const offline = cachedExtractor(inner, cache, { cacheOnly: true });
    expect(await offline.extract("belt wala")).toMatchObject({ designation: "A38" });
    expect(await offline.extract("something new")).toBeNull();
    expect(inner.extract).toHaveBeenCalledTimes(1);
  });
});

describe("resolveAnswer", () => {
  it("turns a choice number into the part and keeps qty and brand", async () => {
    const text = "SKF 6205 bearing 3 nos";
    const first = await parseText(text, base);
    const r = await resolveAnswer(first.question!, "2", text, base);
    expect(r).toMatchObject({
      question: null,
      parsed: { canonicalPartId: "part_6205_zz", qty: 3, brandPref: "SKF" },
    });
  });
  it("accepts a label and asks for a photo when unsure", async () => {
    const q = (await parseText("6205", base)).question!;
    expect((await resolveAnswer(q, "rs", "6205", base)).parsed.canonicalPartId).toBe(
      "part_6205_rs",
    );
    expect((await resolveAnswer(q, "6", "6205", base)).question?.id).toBe("q_photo_6205");
  });
  it("completes a seal from its width", async () => {
    const q = (await parseText("oil seal 35x52", base)).question!;
    expect(q.choices).toEqual(["7 mm", "Not sure: I'll measure it"]);
    expect((await resolveAnswer(q, "1", "oil seal 35x52", base)).parsed.canonicalPartId).toBe(
      "part_seal_35x52x7",
    );
  });
});

describe("photo and voice", () => {
  const url = "https://media.purza.test/p/1.jpg";
  it("uses only codes the vision model could read", async () => {
    const photo = stubPhotoReader({
      [url]: { visibleCodes: ["6205-2RSH"], family: "ball_bearing", brand: "SKF", nameplate: null },
    });
    const r = await intake({ kind: "photo", mediaUrl: url }, { ...base, photo });
    expect(r).toMatchObject({
      source: "vision",
      parsed: { canonicalPartId: "part_6205_2rs", brandPref: "SKF" },
    });
  });
  it("asks for measurements when nothing is legible", async () => {
    const photo = stubPhotoReader({
      [url]: { visibleCodes: [], family: "ball_bearing", brand: null, nameplate: null },
    });
    const r = await intake({ kind: "photo", mediaUrl: url }, { ...base, photo });
    expect(r.question?.id).toBe("q_measure_ball_bearing");
    expect(r.question?.text).toContain("25x52x15");
    expect(r.parsed.canonicalPartId).toBeUndefined();
  });
  it("parses a transcript, and asks to type when there is none", async () => {
    const transcriber = stubTranscriber({ [url]: "B 52 belt do chahiye" });
    const r = await intake({ kind: "voice", mediaUrl: url }, { ...base, transcriber });
    expect(r).toMatchObject({
      transcript: "B 52 belt do chahiye",
      parsed: { canonicalPartId: "part_vbelt_b52", qty: 2 },
    });
    const none = await intake({ kind: "voice", mediaUrl: url }, base);
    expect(none.question?.id).toBe("q_type_it");
  });
});
