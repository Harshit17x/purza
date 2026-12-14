import type { PartCondition } from "@purza/shared";
import { BRANDS } from "../catalog";

/**
 * Reads a supplier's reply to a ping. Suppliers answer with "1", "2", "haan", "nahi hai", "₹450",
 * "NBC hai 380 rs", "2 pcs used 300"… Returns null when the reply cannot be read, so the channel
 * can ask once more instead of guessing.
 */

export interface SupplierReply {
  kind: "have" | "dont_have" | "price";
  /** Per unit, in paise. */
  pricePaise?: number;
  qty?: number;
  condition?: PartCondition;
  /** Brand named in the reply, e.g. "NBC". */
  brand?: string;
}

const NO = [
  /^\s*2\s*$/,
  /\b(no|nope|nahi+n?|nahee|nai|nhi|nako|nahi?\s*hai|not\s+available|out\s+of\s+stock|khatam|na)\b/,
  /(नहीं|नही|नाही|ना\b|❌|👎)/,
];
const YES = [
  /^\s*1\s*$/,
  /\b(yes|yeah|yep|ha+n?|haa+|hai|available|ahe|aahe|stock|ok|okay|have)\b/,
  /(हाँ|हां|है|आहे|✅|👍)/,
];

const PRICE_RES = [
  /(?:₹|rs\.?|inr|rupees?|rate|price|@)\s*(\d{2,6}(?:\.\d{1,2})?)/i,
  /(\d{2,6}(?:\.\d{1,2})?)\s*(?:₹|rs\.?|\/-|rupees?|rupaye|rupay|each|per\s*pc|ka\b)/i,
];

export function parseSupplierReply(
  text: string,
  opts: { designation?: string } = {},
): SupplierReply | null {
  let t = text.toLowerCase().normalize("NFC").trim();
  if (!t) return null;
  if (
    NO.some((re) => re.test(t)) ||
    /\b(?:unavailable|sold out|don't have|dont have|not in stock)\b/.test(t)
  )
    return { kind: "dont_have" };
  // Reject an explicitly different marking before extracting a price or inferring stock.
  const clean = (s: string) =>
    s
      .toLowerCase()
      .replace(/[ ×*-]/g, (x) => (x === "×" || x === "*" ? "x" : ""))
      .replace(/2z$/, "zz");
  const marking = t.match(
    /\b(?:\d{4,5}[ -]?(?:2rs1?|zz|2z|rs|open)|[abc][ -]?\d{2,3}|\d{1,3}(?:\s*[x×*]\s*\d{1,3}){2})\b/g,
  );
  if (opts.designation && marking?.some((m) => clean(m) !== clean(opts.designation!))) return null;
  // The part number itself is not a price: drop it and anything that looks like a dimension.
  if (opts.designation) {
    const digits = opts.designation.replace(/[^0-9]/g, "");
    if (digits.length >= 3) t = t.replace(new RegExp(`\\b[a-z]*${digits}[a-z0-9-]*\\b`, "g"), " ");
  }
  t = t.replace(/\b\d+\s*[x×*]\s*\d+(\s*[x×*]\s*\d+)?\b/g, " ");

  const out: Partial<SupplierReply> = {};
  const qtyM = /(?:only\s+)?(\d{1,4})\s*(?:pcs?|nos?\.?|pieces?|qty|piece|available|nag)\b/.exec(t);
  if (qtyM) {
    out.qty = Number(qtyM[1]);
    t = t.replace(qtyM[0], " ");
  }
  if (/\b(used|purana|old)\b/.test(t)) out.condition = "used";
  else if (/\bsurplus\b/.test(t)) out.condition = "surplus";
  else if (/\b(refurb|reconditioned)\b/.test(t)) out.condition = "refurb";
  const brand = BRANDS.find((b) => new RegExp(`\\b${b.toLowerCase()}\\b`).test(t));
  if (brand) out.brand = brand;

  let price: number | undefined;
  for (const re of PRICE_RES) {
    const m = re.exec(t);
    if (m) {
      price = Number(m[1]);
      break;
    }
  }
  // A bare number on its own (other than the 1/2 menu answers) is a price.
  if (price === undefined) {
    const bare =
      /^\s*(\d{2,6}(?:\.\d{1,2})?)\s*$/.exec(t) ?? /\bhai\s+(\d{2,6}(?:\.\d{1,2})?)\b/.exec(t);
    if (bare) price = Number(bare[1]);
  }

  const says = (res: RegExp[]) => res.some((re) => re.test(t));
  if (out.qty === 0) return { kind: "dont_have" };
  if (price !== undefined && price > 0) {
    return { ...out, kind: "price", pricePaise: Math.round(price * 100) } as SupplierReply;
  }
  if (says(YES) || out.brand || out.qty) return { ...out, kind: "have" } as SupplierReply;
  return null;
}
