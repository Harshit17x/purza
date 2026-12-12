import type { PartFamily } from "@purza/shared";
import {
  BEARING_BASES,
  BRANDS,
  CLOSURE_SUFFIXES,
  beltId,
  bearingId,
  type Catalog,
  type CatalogPart,
  type Variant,
} from "../catalog";
import { preprocess } from "./text";

/**
 * Deterministic designation parser for the seeded families: ball bearings (60/62/63 series),
 * classical V-belts (A/B/C) and oil seals (ID×OD×W). It never guesses: when the part is
 * identified but a detail is missing (closure, width) it returns `ask` with what it knows.
 */

export type AskReason =
  | "closure" // bearing number known, seals/shields unknown
  | "dims_only" // bearing found by its dimensions; closure still unknown
  | "unreadable_suffix" // a suffix we cannot read, e.g. "2RD"
  | "missing_width" // seal ID×OD known, width missing
  | "no_designation"; // family known, no number at all

export type Designation =
  | {
      kind: "match";
      partId: string;
      family: PartFamily;
      /** How it was identified. */
      via: "designation" | "dims";
    }
  | { kind: "ask"; family: PartFamily; base: string; reason: AskReason }
  | { kind: "none" };

export interface Normaliser {
  parse(text: string): Designation;
  part(id: string): CatalogPart | undefined;
  /** Parts sharing a bearing base, e.g. "6205" → its five closures. */
  bearingVariants(base: string): CatalogPart[];
  /** Seal widths in the catalogue for an ID×OD, e.g. "35x52" → [7]. */
  sealWidths(idOd: string): number[];
}

const BASES = new Set(BEARING_BASES);
const BRAND_RE = BRANDS.join("|");

// Family words, after preprocess (upper-case). Devanagari spellings of "bearing" included.
const BEARING_WORD = /(?:\bBE?A?RA?I?NG\b|\bBERAING\b|बेअरिंग|बेयरिंग|बियरिंग)/;
const BELT_WORD = /BELT/;
const SEAL_WORD = /\bSEALS?\b/;
const OIL_SEAL = /\bOIL\s*SEALS?\b/;
// Other belt and seal kinds that are not in the catalogue: never ask or match on these.
const OTHER_BELT = /\b(?:TIMING|HTD|POLY|RIBBED|FLAT|SP[ABCZ]|XP[ABCZ]|[ABC]X\d*|[358]V|\d+M)\b/;
const OTHER_SEAL = /\b(?:KIT|HYDRAULIC|O ?RING|MECHANICAL|GLAND)\b/;

/** Hinglish closure phrases → closure. "cover"/"shield"/"plate" = metal shield. */
const CLOSURE_PHRASES: [RegExp, Variant][] = [
  [/\b(?:DONO|DONON|BOTH|2|DO)\s*(?:SIDE|SIDES|TARAF)\s*(?:RUBBER\s*)?SEAL/, "2rs"],
  [/\b(?:DONO|DONON|BOTH|2|DO)\s*(?:SIDE|SIDES|TARAF)\s*(?:METAL\s*)?(?:COVER|SHIELD|PLATE)/, "zz"],
  [/\b(?:EK|ONE|1|SINGLE)\s*(?:SIDE|TARAF)\s*(?:RUBBER\s*)?SEAL/, "rs"],
  [/\b(?:EK|ONE|1|SINGLE)\s*(?:SIDE|TARAF)\s*(?:METAL\s*)?(?:COVER|SHIELD|PLATE)/, "z"],
];

/** Find a 60/62/63-series base number. A letter run right before it must be a brand ("SKF6205"). */
function findBearingBase(s: string): { base: string; start: number; end: number } | undefined {
  const re = /6[023]\d\d/g;
  for (let m = re.exec(s); m; m = re.exec(s)) {
    const start = m.index;
    const end = start + 4;
    const before = s.slice(0, start);
    if (/\d$/.test(before)) continue;
    const letters = /[A-Z]+$/.exec(before)?.[0];
    if (letters && !new RegExp(`^(?:${BRAND_RE})$`).test(letters)) continue;
    const after = s.slice(end);
    // A digit right after is allowed only as a glued "2RS"/"2Z" closure ("62052RS", "62052 rs").
    if (/^\d/.test(after) && !/^2\s*-?\s*(?:RS|Z)/.test(after)) continue;
    if (!BASES.has(m[0])) continue;
    return { base: m[0], start, end };
  }
  return undefined;
}

const SUFFIX_JOINERS = new Set(["RS", "RS1", "RSH", "RSR", "Z", "ZR"]);

/** Closures named anywhere in the text other than the base number itself. */
function readClosures(rest: string): { found: Set<Variant>; unreadable: boolean } {
  const raw = rest.split(/[^A-Z0-9]+/).filter(Boolean);
  const tokens: string[] = [];
  for (let i = 0; i < raw.length; i++) {
    const t = raw[i]!;
    const next = raw[i + 1];
    if (t === "2" && next && SUFFIX_JOINERS.has(next)) {
      tokens.push(`2${next}`);
      i++;
    } else if (t === "Z" && next === "Z") {
      tokens.push("ZZ");
      i++;
    } else tokens.push(t);
  }
  const found = new Set<Variant>();
  let unreadable = false;
  for (const t of tokens) {
    const v = CLOSURE_SUFFIXES.get(t);
    if (v) found.add(v);
    else if (/^2[A-Z]{1,3}\d?$/.test(t)) unreadable = true; // "2RD": a suffix we cannot read
  }
  for (const [re, v] of CLOSURE_PHRASES) if (re.test(rest)) found.add(v);
  return { found, unreadable };
}

const num = String.raw`(\d{1,3}(?:\.\d)?)`;
const SEP = String.raw`\s*[X*/-]\s*`;
const TRIPLE = new RegExp(String.raw`(?<![\d.])${num}${SEP}${num}${SEP}${num}(?![\d.])`);
const SPACED_TRIPLE = /(?<![\d.])(\d{2,3}) (\d{2,3}) (\d{1,2})(?![\d.])/;
const LABELLED = new RegExp(
  String.raw`\bI\.?D\.?\s*[:=]?\s*${num}\b.*?\bO\.?D\.?\s*[:=]?\s*${num}\b.*?\b(?:W|WIDTH|THK|THICKNESS|H|HEIGHT|T)\s*[:=]?\s*${num}\b`,
);
const PAIR = /(?<![\d.])(\d{1,3})\s*[X*]\s*(\d{2,4})(?![\d.]|\s*[X*/-]\s*\d)/;

function findTriple(s: string): [number, number, number] | undefined {
  const m = LABELLED.exec(s) ?? TRIPLE.exec(s) ?? SPACED_TRIPLE.exec(s);
  return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : undefined;
}

const SECTION_BY_WIDTH: Record<number, string> = { 13: "A", 17: "B", 22: "C" };

export function buildNormaliser(catalog: Catalog): Normaliser {
  const byId = new Map(catalog.parts.map((p) => [p.id, p]));
  const bearingByDims = new Map<string, string>();
  const sealByDims = new Map<string, string>();
  const sealWidths = new Map<string, number[]>();
  for (const p of catalog.parts) {
    if (p.family === "ball_bearing" && p.attrs.closure === "open") {
      bearingByDims.set(`${p.dims.bore}x${p.dims.od}x${p.dims.width}`, p.id.split("_")[1]!);
    }
    if (p.family === "oil_seal") {
      sealByDims.set(p.designation, p.id);
      const key = `${p.dims.id}x${p.dims.od}`;
      sealWidths.set(key, [...(sealWidths.get(key) ?? []), p.dims.width!]);
    }
  }

  const bearing = (s: string): Designation | undefined => {
    const hit = findBearingBase(s);
    if (!hit) return undefined;
    const rest = `${s.slice(0, hit.start)} ${s.slice(hit.end)}`;
    const { found, unreadable } = readClosures(rest);
    if (found.size === 1 && !unreadable) {
      const [v] = found;
      return {
        kind: "match",
        partId: bearingId(hit.base, v!),
        family: "ball_bearing",
        via: "designation",
      };
    }
    const reason: AskReason = unreadable ? "unreadable_suffix" : "closure";
    return { kind: "ask", family: "ball_bearing", base: hit.base, reason };
  };

  const byDimensions = (s: string): Designation | undefined => {
    const t = findTriple(s);
    if (!t) return undefined;
    const key = t.join("x");
    const isBearing = BEARING_WORD.test(s);
    const isSeal = SEAL_WORD.test(s);
    const bearingBase = bearingByDims.get(key);
    const seal = sealByDims.get(key);
    if (isBearing && !isSeal) {
      return bearingBase
        ? { kind: "ask", family: "ball_bearing", base: bearingBase, reason: "dims_only" }
        : { kind: "none" };
    }
    if (seal) return { kind: "match", partId: seal, family: "oil_seal", via: "dims" };
    if (!isSeal && bearingBase)
      return { kind: "ask", family: "ball_bearing", base: bearingBase, reason: "dims_only" };
    return { kind: "none" };
  };

  const belt = (s: string): Designation | undefined => {
    if (OTHER_BELT.test(s))
      return BELT_WORD.test(s) || /\b[ABC]X\d/.test(s) ? { kind: "none" } : undefined;
    const exists = (section: string, len: number): Designation | undefined => {
      const id = beltId(section, len);
      return byId.has(id)
        ? { kind: "match", partId: id, family: "v_belt", via: "designation" }
        : { kind: "none" };
    };
    // "A38", "A-38", "b 52": the section letter must stand alone on its left.
    const direct = /(?<![A-Z0-9])([ABC])\s*-?\s*(\d{2,3})(?![\d.]|\s*[X*])/.exec(s);
    if (direct) return exists(direct[1]!, Number(direct[2]));
    if (!BELT_WORD.test(s)) return undefined;
    // "v belt A section 38 inch", "38 inch A belt"
    const section = /(?<![A-Z0-9])([ABC])(?![A-Z0-9])/.exec(s.replace(/\bV\s*-?\s*BELT/g, " "));
    const inches = /(?<![\d.])(\d{2,3})\s*(?:INCH(?:ES)?|IN\b|")/.exec(s);
    if (section && inches) return exists(section[1]!, Number(inches[1]));
    // "13x965 belt": top width × inside length in mm
    const pair = PAIR.exec(s);
    if (pair) {
      const sec = SECTION_BY_WIDTH[Number(pair[1])];
      const mm = Number(pair[2]);
      const len = Math.round(mm / 25.4);
      if (sec && Math.abs(len * 25.4 - mm) <= 6) return exists(sec, len);
      return { kind: "none" };
    }
    return undefined;
  };

  const sealPair = (s: string): Designation | undefined => {
    if (!SEAL_WORD.test(s)) return undefined;
    const pair = PAIR.exec(s);
    if (!pair) return undefined;
    const key = `${Number(pair[1])}x${Number(pair[2])}`;
    return sealWidths.has(key)
      ? { kind: "ask", family: "oil_seal", base: key, reason: "missing_width" }
      : { kind: "none" };
  };

  /** Family named, no number anywhere: ask for the number or a photo. */
  const familyOnly = (s: string): Designation | undefined => {
    if (/\d/.test(s)) return undefined;
    if (BEARING_WORD.test(s))
      return { kind: "ask", family: "ball_bearing", base: "", reason: "no_designation" };
    if (BELT_WORD.test(s))
      return { kind: "ask", family: "v_belt", base: "", reason: "no_designation" };
    if (OIL_SEAL.test(s) || (SEAL_WORD.test(s) && !OTHER_SEAL.test(s)))
      return { kind: "ask", family: "oil_seal", base: "", reason: "no_designation" };
    return undefined;
  };

  return {
    parse(text) {
      const s = preprocess(text);
      return (
        bearing(s) ?? byDimensions(s) ?? belt(s) ?? sealPair(s) ?? familyOnly(s) ?? { kind: "none" }
      );
    },
    part: (id) => byId.get(id),
    bearingVariants: (base) =>
      (["2rs", "zz", "rs", "z", "open"] as Variant[])
        .map((v) => byId.get(bearingId(base, v)))
        .filter((p): p is CatalogPart => !!p),
    sealWidths: (idOd) => sealWidths.get(idOd) ?? [],
  };
}
