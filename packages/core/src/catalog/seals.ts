import type { CatalogAlias, CatalogPart, CatalogXref } from "./types";

/**
 * Radial shaft oil seals by size (inner × outer × width, mm). One canonical part per size; the lip
 * type (TC double lip, SC single lip) is an attribute the buyer may state, not a separate part.
 * Sizes are common metric catalogue sizes; extend with real dealer stock lists.
 */

// prettier-ignore
const SIZES: [number, number, number][] = [
  [20,35,7],[20,40,7],[22,35,7],[22,40,7],[25,35,7],[25,40,7],[25,42,7],[25,47,7],[25,52,7],[28,40,7],
  [28,47,7],[30,42,7],[30,45,7],[30,47,7],[30,52,7],[30,62,7],[32,45,7],[32,47,7],[32,52,7],[35,47,7],
  [35,50,7],[35,52,7],[35,55,8],[35,62,7],[38,52,7],[38,55,8],[40,52,7],[40,55,8],[40,58,8],[40,62,7],
  [40,62,8],[40,72,8],[42,55,8],[42,62,8],[45,60,8],[45,62,8],[45,65,8],[45,72,8],[48,62,8],[48,65,8],
  [50,65,8],[50,68,8],[50,70,8],[50,72,8],[50,80,10],[55,70,8],[55,72,8],[55,80,8],[60,75,8],[60,80,8],
  [60,85,10],[65,85,10],[65,90,10],[70,90,10],[75,95,10],[75,100,10],[80,100,10],[85,110,12],[90,110,12],[100,120,12],
];

export const sealId = (id: number, od: number, w: number) => `part_seal_${id}x${od}x${w}`;

export function seals() {
  const parts: CatalogPart[] = [];
  const aliases: CatalogAlias[] = [];
  const xrefs: CatalogXref[] = [];
  for (const [id, od, w] of SIZES) {
    const pid = sealId(id, od, w);
    const size = `${id}x${od}x${w}`;
    parts.push({
      id: pid,
      family: "oil_seal",
      designation: size,
      label: `Oil seal ${size} mm`,
      dims: { id, od, width: w },
      attrs: {},
    });
    aliases.push(
      { partId: pid, alias: size },
      { partId: pid, alias: `TC ${size}` },
      { partId: pid, alias: `SC ${size}` },
    );
  }
  // Same shaft and bore, different width: fits only if the housing is deep enough.
  for (const a of SIZES) {
    for (const b of SIZES) {
      if (a !== b && a[0] === b[0] && a[1] === b[1]) {
        xrefs.push({
          partId: sealId(...a),
          equivPartId: sealId(...b),
          tier: "substitute",
          note: `Width ${b[2]} mm instead of ${a[2]} mm: check the housing depth`,
        });
      }
    }
  }
  return { parts, aliases, xrefs };
}
