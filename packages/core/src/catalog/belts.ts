import type { CatalogAlias, CatalogPart } from "./types";

/**
 * Classical wrapped V-belts, sections A, B, C. Designation = section + inside length in inches
 * (A38 = 38 in inside length). Section top width × height in mm per the classical section standard.
 * No cross-references: a different length or section does not fit.
 */

const SECTIONS = {
  A: { topWidth: 13, height: 8, lengths: [20, 80] },
  B: { topWidth: 17, height: 11, lengths: [30, 120] },
  C: { topWidth: 22, height: 14, lengths: [60, 180] },
} as const;

export const beltId = (section: string, lengthIn: number) =>
  `part_vbelt_${section.toLowerCase()}${lengthIn}`;

export function belts() {
  const parts: CatalogPart[] = [];
  const aliases: CatalogAlias[] = [];
  for (const [section, s] of Object.entries(SECTIONS)) {
    for (let len = s.lengths[0]; len <= s.lengths[1]; len++) {
      const id = beltId(section, len);
      parts.push({
        id,
        family: "v_belt",
        designation: `${section}${len}`,
        label: `${section}${len} V-belt (classical ${section} section, ${len} in inside length)`,
        dims: {
          top_width: s.topWidth,
          height: s.height,
          length_in: len,
          length_mm: Math.round(len * 25.4),
        },
        attrs: { section },
      });
      aliases.push({ partId: id, alias: `${section}-${len}` });
    }
  }
  return { parts, aliases, xrefs: [] };
}
