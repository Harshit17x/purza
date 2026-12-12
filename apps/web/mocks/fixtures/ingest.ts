import type { IngestPreview } from "@purza/shared";
import { orgId } from "./orgs";

/** Ingest previews, one per kind. Rows below 0.8 confidence are flagged for review. */

export const INGEST_PHOTO: IngestPreview = {
  ingestId: "ing_photo_001",
  orgId: orgId(23),
  kind: "photo",
  source: "paper_photo",
  rows: [
    {
      rowId: "r1",
      rawText: "6205 2RS — 4 nos",
      partGuess: {
        family: "ball_bearing",
        designation: "6205-2RS",
        canonicalPartId: "part_6205_2rs",
      },
      qty: 4,
      unit: "pcs",
      confidence: 0.93,
      needsReview: false,
    },
    {
      rowId: "r2",
      rawText: "6310 ZZ - 2",
      partGuess: {
        family: "ball_bearing",
        designation: "6310-ZZ",
        canonicalPartId: "part_6310_zz",
      },
      qty: 2,
      unit: "pcs",
      confidence: 0.88,
      needsReview: false,
    },
    {
      rowId: "r3",
      rawText: "63?0 ZZ — 2",
      partGuess: { family: "ball_bearing", designation: "6310-ZZ" },
      qty: 2,
      unit: "pcs",
      confidence: 0.55,
      needsReview: true,
    },
    {
      rowId: "r4",
      rawText: "B-52 belt — 5",
      partGuess: { family: "v_belt", designation: "B52", canonicalPartId: "part_vbelt_b52" },
      qty: 5,
      unit: "pcs",
      confidence: 0.9,
      needsReview: false,
    },
    {
      rowId: "r5",
      rawText: "seal 35 52 ? — 6",
      partGuess: { family: "oil_seal", designation: "35x52x?" },
      qty: 6,
      unit: "pcs",
      confidence: 0.42,
      needsReview: true,
    },
    {
      rowId: "r6",
      rawText: "(smudged line)",
      partGuess: null,
      qty: null,
      unit: "pcs",
      confidence: 0.1,
      needsReview: true,
    },
  ],
};

export const INGEST_CSV: IngestPreview = {
  ingestId: "ing_csv_001",
  orgId: orgId(21),
  kind: "csv",
  source: "spreadsheet",
  columnMapping: { "Item Desc": "designation", "Qty in hand": "qty", UOM: "unit", Rack: "ignore" },
  rows: [
    {
      rowId: "r1",
      rawText: "6205-2RS1 SKF | 10 | NOS",
      partGuess: {
        family: "ball_bearing",
        designation: "6205-2RS",
        canonicalPartId: "part_6205_2rs",
      },
      qty: 10,
      unit: "pcs",
      confidence: 0.97,
      needsReview: false,
    },
    {
      rowId: "r2",
      rawText: "TC SEAL 35X52X7 | 12 | NOS",
      partGuess: {
        family: "oil_seal",
        designation: "35x52x7",
        canonicalPartId: "part_seal_35x52x7",
      },
      qty: 12,
      unit: "pcs",
      confidence: 0.94,
      needsReview: false,
    },
    {
      rowId: "r3",
      rawText: "V BELT A38 | 6 | SET",
      partGuess: { family: "v_belt", designation: "A38", canonicalPartId: "part_vbelt_a38" },
      qty: 6,
      unit: "set",
      confidence: 0.86,
      needsReview: false,
    },
    {
      rowId: "r4",
      rawText: "Brg 62/22 | 3 | NOS",
      partGuess: { family: "ball_bearing", designation: "62/22" },
      qty: 3,
      unit: "pcs",
      confidence: 0.6,
      needsReview: true,
    },
  ],
};

/** A supplier's own typed message counts as a direct stock confirmation. */
export const INGEST_TEXT_INPUT = "6205 ke 4 piece, 6310 ke 2";
export const INGEST_TEXT: IngestPreview = {
  ingestId: "ing_text_001",
  orgId: orgId(2),
  kind: "text",
  source: "confirmed_reply",
  rows: [
    {
      rowId: "r1",
      rawText: "6205 ke 4 piece",
      partGuess: { family: "ball_bearing", designation: "6205" },
      qty: 4,
      unit: "pcs",
      confidence: 0.82,
      needsReview: false,
    },
    {
      rowId: "r2",
      rawText: "6310 ke 2",
      partGuess: { family: "ball_bearing", designation: "6310" },
      qty: 2,
      unit: "pcs",
      confidence: 0.8,
      needsReview: false,
    },
  ],
};
