import { bearings } from "./bearings";
import { belts } from "./belts";
import { seals } from "./seals";
import type { Catalog } from "./types";

export * from "./types";
export {
  BEARING_BASES,
  CLOSURE_LABELS,
  CLOSURE_SUFFIXES,
  bearingId,
  boreFromCode,
  type Variant,
} from "./bearings";
export { beltId } from "./belts";
export { sealId } from "./seals";

/** Brands the parser should recognise and strip (brand preference, not part identity). */
export const BRANDS = [
  "SKF",
  "FAG",
  "NSK",
  "NTN",
  "NBC",
  "KOYO",
  "TIMKEN",
  "ZKL",
  "URB",
  "FENNER",
  "GATES",
  "OPTIBELT",
  "PIX",
  "NOK",
  "CFW",
] as const;

export function buildCatalog(): Catalog {
  const groups = [bearings(), belts(), seals()];
  return {
    parts: groups.flatMap((g) => g.parts),
    aliases: groups.flatMap((g) => g.aliases),
    xrefs: groups.flatMap((g) => g.xrefs),
  };
}
