import type { CatalogAlias, CatalogPart, CatalogXref } from "./types";

/**
 * Deep-groove ball bearings, series 60, 62, 63, bore codes 00–20.
 * Bore: codes 00–03 = 10/12/15/17 mm; from 04 up, bore = code × 5.
 * Outer diameter and width follow the ISO 15 dimension series as published in maker catalogues;
 * check against a current catalogue before relying on an edge size.
 */

// [series]: [od, width] for bore codes 00..20
// prettier-ignore
const OD_WIDTH: Record<"60" | "62" | "63", [number, number][]> = {
  "60": [[26,8],[28,8],[32,9],[35,10],[42,12],[47,12],[55,13],[62,14],[68,15],[75,16],[80,16],[90,18],[95,18],[100,18],[110,20],[115,20],[125,22],[130,22],[140,24],[145,24],[150,24]],
  "62": [[30,9],[32,10],[35,11],[40,12],[47,14],[52,15],[62,16],[72,17],[80,18],[85,19],[90,20],[100,21],[110,22],[120,23],[125,24],[130,25],[140,26],[150,28],[160,30],[170,32],[180,34]],
  "63": [[35,11],[37,12],[42,13],[47,14],[52,15],[62,17],[72,19],[80,21],[90,23],[100,25],[110,27],[120,29],[130,31],[140,33],[150,35],[160,37],[170,39],[180,41],[190,43],[200,45],[215,47]],
};

export const boreFromCode = (code: number): number => [10, 12, 15, 17][code] ?? code * 5;

export type Variant = "2rs" | "rs" | "zz" | "z" | "open";

const VARIANTS: Record<Variant, { suffix: string; label: string; aliases: [string, string?][] }> = {
  "2rs": {
    suffix: "-2RS",
    label: "sealed both sides (rubber)",
    aliases: [
      ["2RS"],
      ["2RS1", "SKF"],
      ["2RSH", "SKF"],
      ["2RSR", "FAG"],
      ["DDU", "NSK"],
      ["LLU", "NTN"],
    ],
  },
  rs: {
    suffix: "-RS",
    label: "sealed one side (rubber)",
    aliases: [["RS"], ["RS1", "SKF"], ["RSH", "SKF"], ["RSR", "FAG"], ["DU", "NSK"], ["LU", "NTN"]],
  },
  zz: {
    suffix: "-ZZ",
    label: "shielded both sides (metal)",
    aliases: [["ZZ"], ["2Z", "SKF"], ["2ZR", "FAG"]],
  },
  z: { suffix: "-Z", label: "shielded one side (metal)", aliases: [["Z"], ["ZR", "FAG"]] },
  open: { suffix: "", label: "open (no seals or shields)", aliases: [["OPEN"]] },
};

/** Substitutes between closure types of the same size. Symmetric. */
const SUBSTITUTES: [Variant, Variant, string][] = [
  ["2rs", "rs", "One seal instead of two: one side is open"],
  ["2rs", "zz", "Metal shields instead of rubber seals: less protection from dust and water"],
  ["rs", "z", "Metal shield instead of rubber seal on one side"],
  ["zz", "z", "One shield instead of two: one side is open"],
  ["2rs", "open", "Open bearing: no seals or shields"],
  ["rs", "open", "Open bearing: no seals or shields"],
  ["zz", "open", "Open bearing: no seals or shields"],
  ["z", "open", "Open bearing: no seals or shields"],
];

export const bearingId = (base: string, v: Variant) => `part_${base}_${v}`;

/** Every closure suffix the catalogue knows (generic and brand-specific), upper-case, to its closure. */
export const CLOSURE_SUFFIXES: ReadonlyMap<string, Variant> = new Map(
  (Object.entries(VARIANTS) as [Variant, (typeof VARIANTS)[Variant]][]).flatMap(([v, def]) =>
    def.aliases.map(([suffix]) => [suffix, v] as const),
  ),
);

/** Human label per closure, e.g. "sealed both sides (rubber)". */
export const CLOSURE_LABELS: Readonly<Record<Variant, string>> = Object.fromEntries(
  Object.entries(VARIANTS).map(([v, def]) => [v, def.label]),
) as Record<Variant, string>;

/** Every base designation, e.g. "6205". */
export const BEARING_BASES: string[] = Object.entries(OD_WIDTH).flatMap(([series, rows]) =>
  rows.map((_, code) => `${series}${String(code).padStart(2, "0")}`),
);

export function bearings() {
  const parts: CatalogPart[] = [];
  const aliases: CatalogAlias[] = [];
  const xrefs: CatalogXref[] = [];
  for (const [series, rows] of Object.entries(OD_WIDTH)) {
    rows.forEach(([od, width], code) => {
      const base = `${series}${String(code).padStart(2, "0")}`;
      const dims = { bore: boreFromCode(code), od, width };
      for (const [v, def] of Object.entries(VARIANTS) as [Variant, (typeof VARIANTS)[Variant]][]) {
        const id = bearingId(base, v);
        parts.push({
          id,
          family: "ball_bearing",
          designation: `${base}${def.suffix}`,
          label: `${base}${def.suffix} ball bearing, ${def.label}`,
          dims,
          attrs: { series, closure: v },
        });
        for (const [suffix, brand] of def.aliases) {
          aliases.push({ partId: id, alias: `${base}-${suffix}`, ...(brand ? { brand } : {}) });
        }
      }
      for (const [a, b, note] of SUBSTITUTES) {
        xrefs.push({
          partId: bearingId(base, a),
          equivPartId: bearingId(base, b),
          tier: "substitute",
          note,
        });
        xrefs.push({
          partId: bearingId(base, b),
          equivPartId: bearingId(base, a),
          tier: "substitute",
          note,
        });
      }
    });
  }
  return { parts, aliases, xrefs };
}
