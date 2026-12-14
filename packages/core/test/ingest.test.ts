import { describe, expect, it } from "vitest";
import {
  buildCatalog,
  buildNormaliser,
  mapColumns,
  parseStockText,
  parseTable,
  readCsv,
  rowsFromRegister,
  splitStockText,
} from "../src";

const n = buildNormaliser(buildCatalog());

describe("stock text", () => {
  it("splits spoken and typed lists", () => {
    expect(splitStockText("6205 ke 4 piece, 6310 ke 2 aur A38 belt 3 nos")).toEqual([
      "6205 ke 4 piece",
      "6310 ke 2",
      "A38 belt 3 nos",
    ]);
    expect(splitStockText("1. 6205 ZZ - 12\n2) 35x52x7 oil seal = 10")).toEqual([
      "6205 ZZ - 12",
      "35x52x7 oil seal = 10",
    ]);
  });

  it("reads part and quantity with honest confidence", () => {
    const rows = parseStockText(
      "6205 2RS SKF 4 nos\n6205 ZZ - 12\nA-38 belt ke 3\n6310 2\n6205 bearing 5 pcs\nkuch bhi 7",
      n,
    );
    const [a, b, c, d, e, f] = rows;
    expect(a).toMatchObject({ qty: 4, partGuess: { designation: "6205-2RS" }, needsReview: false });
    expect(b).toMatchObject({ qty: 12, partGuess: { designation: "6205-ZZ" }, needsReview: false });
    expect(c).toMatchObject({ qty: 3, partGuess: { family: "v_belt" }, needsReview: false });
    expect(d!.qty).toBe(2);
    expect(d!.partGuess?.designation).toMatch(/^6310/);
    // Closure unknown: kept, but a human must confirm which 6205.
    expect(e).toMatchObject({
      qty: 5,
      partGuess: { family: "ball_bearing", designation: "6205" },
      needsReview: true,
    });
    expect(f).toMatchObject({ partGuess: null, needsReview: true });
    for (const r of rows) expect(r.confidence).toBeLessThanOrEqual(1);
  });

  it("flags lines with no quantity", () => {
    const [r] = parseStockText("6205 2RS", n);
    expect(r).toMatchObject({ qty: null, needsReview: true });
  });

  it("lowers confidence for voice", () => {
    const [typed] = parseStockText("6205 ZZ 4 nos", n);
    const [voice] = parseStockText("6205 ZZ 4 nos", n, 0.85);
    expect(voice!.confidence).toBeLessThan(typed!.confidence);
  });
});

describe("spreadsheets", () => {
  it("maps random headers by name", () => {
    const { header, rows } = readCsv(
      'STOCK REGISTER DEC 2026\nSr No,Item Description,Make,Qty in hand,UOM\n1,6205 ZZ,SKF,12,nos\n2,"A 38 belt",Fenner,4,pcs\n3,35x52x7 oil seal,NOK,10,nos\n',
    );
    expect(header).toEqual(["Sr No", "Item Description", "Make", "Qty in hand", "UOM"]);
    const t = parseTable(header, rows, n);
    expect(t.mapping).toEqual({
      "Sr No": "ignore",
      "Item Description": "designation",
      Make: "brand",
      "Qty in hand": "qty",
      UOM: "unit",
    });
    expect(t.rows.map((r) => [r.partGuess?.designation, r.qty])).toEqual([
      ["6205-ZZ", 12],
      [expect.stringMatching(/^A38/), 4],
      [expect.stringMatching(/^35x52x7/i), 10],
    ]);
    expect(t.rows.every((r) => !r.needsReview)).toBe(true);
  });

  it("falls back to cell contents when headers say nothing", () => {
    const header = ["A", "B", "C"];
    const rows = [
      ["x1", "6205 2RS", "8"],
      ["x2", "6306 ZZ", "3"],
      ["x3", "A40", "2"],
    ];
    expect(mapColumns(header, rows, n)).toEqual({ A: "ignore", B: "designation", C: "qty" });
  });
});

describe("register photos", () => {
  it("caps paper readings and flags illegible lines", () => {
    const rows = rowsFromRegister(
      {
        rows: [
          { text: "6205 ZZ SKF", qty: 12, legible: true },
          { text: "6305 2RS", qty: 3, legible: false },
          { text: "", qty: 1, legible: true },
        ],
      },
      n,
    );
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({ qty: 12, needsReview: false });
    expect(rows[0]!.confidence).toBeLessThan(0.9);
    expect(rows[1]!.needsReview).toBe(true);
  });
});
