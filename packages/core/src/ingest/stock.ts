import { z } from "zod";
import { REVIEW_THRESHOLD, type IngestRow, type StockUnit } from "@purza/shared";
import type { Normaliser } from "../normalise/designation";
import { parseQty, preprocess } from "../normalise/text";

/**
 * Messy stock → inventory rows. Works on a typed or spoken list ("6205 ke 4 piece, 6310 ke 2"),
 * a spreadsheet with random headers, or lines read off a paper register. Every row carries a
 * confidence; rows under REVIEW_THRESHOLD are flagged and never published without a human tap.
 */

export type StockLine = {
  text: string;
  qty?: number | null | undefined;
  unit?: StockUnit | undefined;
};

const round2 = (x: number) => Math.round(x * 100) / 100;

/** Splits a free-text stock list into lines. Commas inside numbers and "35x52x7" stay intact. */
export function splitStockText(text: string): string[] {
  return (
    text
      .split(/\n|;|,(?!\d)|\s\+\s|\b(?:aur|and|&)\b/i)
      // Drop list bullets ("-", "•", "1.", "2)") but keep part numbers that start a line.
      .map((s) => s.replace(/^\s*(?:[-•*·]|\d{1,2}[.)])\s+/, "").trim())
      .filter((s) => s.length >= 2)
  );
}

const QTY_PATTERNS: RegExp[] = [
  /\b(?:KE|KA|KI|BAL|BALANCE|STOCK|QTY|CLOSING)\s*[:=-]?\s*(\d{1,4})\b/,
  /[-=:]\s*(\d{1,4})\s*(?:PCS?|NOS?|PIECES?|SETS?|MTRS?)?\s*$/,
];

interface QtyRead {
  qty: number | null;
  unit: StockUnit;
  /** 1 when stated with a unit word, lower when inferred. */
  certainty: number;
  rest: string;
}

function readQty(line: string, n: Normaliser): QtyRead {
  const s = preprocess(line);
  const stated = parseQty(line);
  if (stated.stated) {
    const rest = s.replace(new RegExp(`\\b${stated.qty}\\s*[A-Z]*\\b`), " ");
    return { qty: stated.qty, unit: stated.unit, certainty: 1, rest };
  }
  for (const re of QTY_PATTERNS) {
    const m = re.exec(s);
    if (m) return { qty: Number(m[1]), unit: "pcs", certainty: 0.95, rest: s.replace(m[0], " ") };
  }
  // A bare trailing number ("6310 2") counts only if the rest is still a part on its own.
  const trail = /\s(\d{1,3})\s*$/.exec(s);
  if (trail) {
    const rest = s.slice(0, trail.index);
    if (n.parse(rest).kind !== "none")
      return { qty: Number(trail[1]), unit: "pcs", certainty: 0.85, rest };
  }
  return { qty: null, unit: "pcs", certainty: 0.6, rest: s };
}

/** One stock line → one row. `scale` lowers confidence for sources that can misread (photo, voice). */
export function parseStockLine(
  line: StockLine,
  n: Normaliser,
  rowId: string,
  scale = 1,
): IngestRow {
  const q =
    line.qty !== undefined && line.qty !== null
      ? {
          qty: line.qty,
          unit: line.unit ?? ("pcs" as StockUnit),
          certainty: 1,
          rest: preprocess(line.text),
        }
      : readQty(line.text, n);
  const d = n.parse(q.rest);

  let partGuess: IngestRow["partGuess"] = null;
  let base = 0.1;
  if (d.kind === "match") {
    const part = n.part(d.partId)!;
    partGuess = { family: d.family, designation: part.designation, canonicalPartId: part.id };
    base = d.via === "designation" ? 0.97 : 0.85;
  } else if (d.kind === "ask") {
    partGuess = { family: d.family, designation: d.base };
    base = 0.55;
  }
  const confidence = round2(Math.min(1, base * q.certainty * scale));
  return {
    rowId,
    rawText: line.text.trim(),
    partGuess,
    qty: q.qty,
    unit: q.unit,
    confidence,
    needsReview: confidence < REVIEW_THRESHOLD,
  };
}

export function parseStockText(text: string, n: Normaliser, scale = 1): IngestRow[] {
  return splitStockText(text).map((t, i) => parseStockLine({ text: t }, n, `r${i + 1}`, scale));
}

// ─── Spreadsheets ───────────────────────────────────────────────────────────

export type ColumnRole = "designation" | "qty" | "unit" | "brand" | "ignore";

const HEADER_RULES: [ColumnRole, RegExp][] = [
  ["qty", /\b(qty|quantity|stock|bal(ance)?|closing|in\s*hand|nos|count|maatra|मात्रा|संख्या)\b/i],
  ["unit", /\b(unit|uom)\b/i],
  ["brand", /\b(make|brand|company|mfr|manufacturer)\b/i],
  [
    "designation",
    /\b(item|desc|description|part|particulars?|name|size|material|product|model|no\.?|number|माल|सामान)\b/i,
  ],
];

/**
 * Header → role, by header words first, then by content: the column whose cells parse as parts
 * is the designation, the mostly-numeric one is the quantity.
 */
export function mapColumns(
  header: string[],
  rows: string[][],
  n: Normaliser,
): Record<string, ColumnRole> {
  const roles: ColumnRole[] = header.map(
    (h) => HEADER_RULES.find(([, re]) => re.test(h))?.[0] ?? "ignore",
  );
  const sample = rows.slice(0, 30);
  const share = (col: number, test: (v: string) => boolean) =>
    sample.length ? sample.filter((r) => r[col] && test(r[col]!)).length / sample.length : 0;
  const isPart = (v: string) => n.parse(v).kind !== "none";
  const isNum = (v: string) => /^\s*\d{1,5}(\.\d+)?\s*[a-z]*\s*$/i.test(v);

  // Several "designation" headers (e.g. "Sr No" and "Item"): keep the one whose cells are parts.
  const desig = roles.map((r, i) => (r === "designation" ? i : -1)).filter((i) => i >= 0);
  if (desig.length > 1) {
    const best = desig.reduce((a, b) => (share(b, isPart) > share(a, isPart) ? b : a));
    for (const i of desig) if (i !== best) roles[i] = "ignore";
  }
  if (!roles.includes("designation")) {
    const scores = header.map((_, i) => (roles[i] === "ignore" ? share(i, isPart) : 0));
    const best = scores.indexOf(Math.max(...scores));
    if (scores[best]! >= 0.3) roles[best] = "designation";
  }
  if (!roles.includes("qty")) {
    const scores = header.map((_, i) => (roles[i] === "ignore" ? share(i, isNum) : 0));
    const best = scores.indexOf(Math.max(...scores));
    if (scores[best]! >= 0.5) roles[best] = "qty";
  }
  return Object.fromEntries(header.map((h, i) => [h || `col${i + 1}`, roles[i]!]));
}

const UNIT_OF: [RegExp, StockUnit][] = [
  [/^(set|sets|pair)/i, "set"],
  [/^(m|mtr|mtrs|meter|metre)/i, "mtr"],
];

export function parseTable(
  header: string[],
  rows: string[][],
  n: Normaliser,
): { mapping: Record<string, ColumnRole>; rows: IngestRow[] } {
  const mapping = mapColumns(header, rows, n);
  const roles = Object.values(mapping);
  const col = (role: ColumnRole) => roles.indexOf(role);
  const [d, q, u, b] = [col("designation"), col("qty"), col("unit"), col("brand")];
  const out: IngestRow[] = [];
  for (const r of rows) {
    const text = [b >= 0 ? r[b] : "", d >= 0 ? r[d] : r.join(" ")].filter(Boolean).join(" ").trim();
    if (!text) continue;
    const qtyCell = q >= 0 ? r[q]?.trim() : undefined;
    const number =
      /^(\d{1,6})(?:\.0+)?\s*(?:pcs?|pieces?|nos?\.?|sets?|pairs?|mtrs?|m|metres?|meters?|nag|नग)?$/i.exec(
        preprocess(qtyCell ?? ""),
      );
    const qtyNum = number ? Number(number[1]) : null;
    const unitCell = u >= 0 ? r[u] : qtyCell?.replace(/[\d.\s]/g, "");
    const unit = UNIT_OF.find(([re]) => unitCell && re.test(unitCell))?.[1] ?? "pcs";
    const row = parseStockLine(
      { text, qty: qtyNum, unit },
      n,
      `r${out.length + 1}`,
      q >= 0 ? 1 : 0.9,
    );
    if (q >= 0 && !number) {
      row.rawText += " · Qty " + (qtyCell || "—");
      row.qty = null;
      row.confidence = Math.min(0.55, row.confidence);
      row.needsReview = true;
    }
    out.push(row);
  }
  return { mapping, rows: out };
}

/** Minimal CSV reader (quotes, commas, CRLF). Returns header + rows. */
export function readCsv(text: string): { header: string[]; rows: string[][] } {
  const out: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  const src = text.replace(/^\uFEFF/, "");
  for (let i = 0; i < src.length; i++) {
    const ch = src[i]!;
    if (quoted) {
      if (ch === '"' && src[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === "," || ch === "\t" || ch === ";") {
      row.push(cell.trim());
      cell = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && src[i + 1] === "\n") i++;
      row.push(cell.trim());
      if (row.some(Boolean)) out.push(row);
      row = [];
      cell = "";
    } else cell += ch;
  }
  row.push(cell.trim());
  if (row.some(Boolean)) out.push(row);
  // The header is the first row with at least two non-empty cells (sheets often start with a title).
  const h = out.findIndex((r) => r.filter(Boolean).length >= 2);
  return h < 0 ? { header: [], rows: [] } : { header: out[h]!, rows: out.slice(h + 1) };
}

// ─── Paper register photos ──────────────────────────────────────────────────

/** What the vision model reads off a photo of a handwritten stock register. */
export const RegisterReading = z.object({
  rows: z.array(
    z.object({
      /** The item as written, verbatim (part number, size, brand). */
      text: z.string(),
      /** Quantity in stock on that line; null when not written or not legible. */
      qty: z.number().int().nonnegative().nullable(),
      /** false when the line is hard to read. */
      legible: z.boolean(),
    }),
  ),
});
export type RegisterReading = z.infer<typeof RegisterReading>;

export const REGISTER_SYSTEM_PROMPT = `You read photos of handwritten stock registers kept by spare-parts shops and factory stores in Nagpur, India. Entries mix English, Hindi and Marathi, with abbreviations.

Return one row per stock line you can see.
- text: copy the item exactly as written: part number, size, brand (for example "6205 ZZ SKF", "A-38 belt", "35x52x7 oil seal"). Never invent or complete a number.
- qty: the current stock (balance / closing / last number on the line). If several numbers could be the quantity, use the balance. null if you cannot tell.
- legible: false if any part of the line is hard to read.
Skip headers, dates, totals and crossed-out lines.`;

/** Register photo → rows. Paper readings are capped below full confidence; illegible lines drop further. */
export function rowsFromRegister(reading: RegisterReading, n: Normaliser): IngestRow[] {
  return reading.rows
    .filter((r) => r.text.trim())
    .map((r, i) =>
      parseStockLine({ text: r.text, qty: r.qty }, n, `r${i + 1}`, r.legible ? 0.9 : 0.6),
    );
}
