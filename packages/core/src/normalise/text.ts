import { BRANDS } from "../catalog";

/**
 * Text clean-up shared by every parser: Devanagari digits, the letter O typed for zero inside a number,
 * and part numbers typed digit by digit ("6 2 0 5"). Output is upper-case.
 */
export function preprocess(text: string): string {
  return (
    text
      .normalize("NFKC")
      .replace(/[०-९]/g, (d) => String(d.charCodeAt(0) - 0x0966))
      .toUpperCase()
      .replace(/×/g, "X")
      // 62O5 → 6205: an O between digits is a zero.
      .replace(/(?<=\d)O(?=\d)/g, "0")
      // "6 2 0 5" → "6205": four or more single digits separated by single spaces.
      .replace(/(?<!\d)\d(?: \d){3,}(?!\d)/g, (m) => m.replace(/ /g, ""))
  );
}

export type Unit = "pcs" | "set" | "mtr";

const UNIT_WORDS: [RegExp, Unit][] = [
  [/^(?:PCS?|PIECES?|NOS?|NUMBERS?|NAG|QTY|UNITS?)$/, "pcs"],
  [/^(?:SETS?|PAIRS?)$/, "set"],
  [/^(?:MTRS?|METERS?|METRES?|M)$/, "mtr"],
];
const unitOf = (word: string): Unit | undefined => UNIT_WORDS.find(([re]) => re.test(word))?.[1];

const NUMBER_WORDS: Record<string, number> = {
  EK: 1,
  ONE: 1,
  DO: 2,
  TWO: 2,
  TEEN: 3,
  THREE: 3,
  CHAAR: 4,
  CHAR: 4,
  FOUR: 4,
  PAANCH: 5,
  PANCH: 5,
  FIVE: 5,
};

const WANT = /^(?:CHAHIYE|CHAHIE|CHAIYE|CHAHIYEN|PAHIJE|PAHIJET|DENA|DO|BHEJO|NEED)$/;

/**
 * Quantity and unit: "2 pcs", "4 nos", "2 piece", "set of 3", "do" (Hindi two) at the end.
 * Ignores numbers that are part of a designation; defaults to 1 pcs.
 */
export function parseQty(text: string): { qty: number; unit: Unit; stated: boolean } {
  const s = preprocess(text);
  const tokens = s
    .replace(/नग/g, " NAG ")
    .split(/[^A-Z0-9]+/)
    .filter(Boolean);
  for (let i = 0; i + 1 < tokens.length; i++) {
    const n = Number(tokens[i]);
    const unit = unitOf(tokens[i + 1]!);
    // "NO 6310" is "number 6310", not a quantity; only count small numbers before a unit word.
    if (unit && Number.isInteger(n) && n > 0 && n <= 999 && /^\d{1,3}$/.test(tokens[i]!)) {
      return { qty: n, unit, stated: true };
    }
  }
  // Require a completed marking before a multiplier, never the middle of a dimension.
  const mult = /(?:[A-Z]|\b\d{4,5}|[A-Z]\d{2,3})\s+X\s*([1-9]\d{0,2})\b(?!\s*X)/.exec(s);
  if (mult) return { qty: Number(mult[1]), unit: "pcs", stated: true };
  const setOf = /\bSET OF (\d{1,3})\b/.exec(s);
  if (setOf) return { qty: Number(setOf[1]), unit: "pcs", stated: true };
  // Hindi/English number words: before a unit or "chahiye", or as the last word ("…ka bearing do").
  for (let i = 1; i < tokens.length; i++) {
    const n = NUMBER_WORDS[tokens[i]!];
    const next = tokens[i + 1];
    if (n && (next === undefined || unitOf(next) || WANT.test(next))) {
      return { qty: n, unit: (next && unitOf(next)) || "pcs", stated: true };
    }
  }
  return { qty: 1, unit: "pcs", stated: false };
}

/** First brand named in the text, in its catalogue spelling. */
export function parseBrand(text: string): string | undefined {
  const s = preprocess(text);
  return BRANDS.find((b) => new RegExp(`(?<![A-Z])${b}(?![A-Z])`).test(s));
}

export type UrgencyGuess = "line_down" | "today" | "this_week";

/** "line band hai", "breakdown", "machine ruki" → line_down; "aaj", "today" → today. */
export function parseUrgency(text: string): UrgencyGuess | undefined {
  const s = preprocess(text);
  if (
    /\b(?:LINE (?:BAND|DOWN|STOP)|BREAKDOWN|BREAK DOWN|MACHINE (?:BAND|RUKI|DOWN)|PRODUCTION (?:BAND|STOP))/.test(
      s,
    )
  )
    return "line_down";
  if (/\b(?:URGENT|JALDI|ASAP|TURANT|AAJ|TODAY|ABHI)\b/.test(s)) return "today";
  return undefined;
}

/** Explicit willingness to take used or second-hand stock. */
export const acceptsUsedIn = (text: string) =>
  /\b(?:USED|SECOND[- ]?HAND|PURANA|REFURB(?:ISHED)?)\b/.test(preprocess(text)) &&
  !/\b(?:NO|NOT|NEVER|NAHI|NHI|NEW ONLY|ONLY NEW|DON'T|DONT|WITHOUT)\b|नहीं|नाही/.test(
    preprocess(text),
  );

/** "Only SKF", "original", "genuine" → no equivalents from other makers. */
export const brandStrictIn = (text: string) =>
  /\b(?:ONLY|SIRF|ORIGINAL|GENUINE)\b/.test(preprocess(text));

/** Cluster named in the text, if any. */
export function parseClusterHint(text: string): string | undefined {
  const s = preprocess(text);
  if (/\bHINGNA\b/.test(s)) return "hingna";
  if (/\bBUTIBORI\b/.test(s)) return "butibori";
  if (/\bMIHAN\b/.test(s)) return "mihan";
  return undefined;
}
