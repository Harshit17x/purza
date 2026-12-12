import type { EquivTier, ParsedPart } from "@purza/shared";
import { normAlias, type Catalog, type CatalogPart } from "../catalog";
import { buildAliasIndex, type AliasIndex } from "./alias";
import type { Normaliser } from "./designation";

/**
 * Map a parsed part (from the rules or from the LLM) to one catalogue part. Tiers, in order:
 *   1. alias — the designation is a known alias, or the designation parser identifies it;
 *   2. dims  — the family's dimensions match a catalogue part exactly (or differ in one attribute → substitute);
 *   3. fuzzy — trigram similarity on aliases (and pgvector when embeddings exist), injected by the DB layer.
 * Never returns a part when nothing matches well enough.
 */

export interface CanonicalMatch {
  partId: string;
  tier: EquivTier;
  confidence: number;
  /** Attributes that differ from what was asked, e.g. ["width"]. Empty for an exact match. */
  diffAttrs: string[];
  via: "alias" | "dims" | "trigram" | "vector";
}

export type FuzzyLookup = (
  designation: string,
  family: ParsedPart["family"],
) => Promise<{ partId: string; similarity: number; via: "trigram" | "vector" } | null>;

/** Below this similarity a fuzzy hit is ignored. */
export const FUZZY_MIN = 0.6;

const DIM_KEYS: Partial<Record<ParsedPart["family"], string[]>> = {
  ball_bearing: ["bore", "od", "width"],
  oil_seal: ["id", "od", "width"],
  v_belt: ["top_width", "length_in"],
};

export interface CanonicalMatcher {
  match(p: Pick<ParsedPart, "family" | "designation" | "dims">): Promise<CanonicalMatch | null>;
}

export function buildCanonicalMatcher(
  catalog: Catalog,
  normaliser: Normaliser,
  fuzzy?: FuzzyLookup,
): CanonicalMatcher {
  const aliases: AliasIndex = buildAliasIndex(catalog.aliases);
  const byFamily = new Map<string, CatalogPart[]>();
  for (const p of catalog.parts) byFamily.set(p.family, [...(byFamily.get(p.family) ?? []), p]);

  const byDims = (
    family: ParsedPart["family"],
    dims: Record<string, number>,
  ): CanonicalMatch | null => {
    const keys = DIM_KEYS[family];
    if (!keys || !keys.every((k) => typeof dims[k] === "number")) return null;
    const parts = byFamily.get(family) ?? [];
    // Bearings: several closures share dimensions; dims alone cannot pick one.
    const exact = parts.filter((p) => keys.every((k) => p.dims[k] === dims[k]));
    if (exact.length === 1)
      return { partId: exact[0]!.id, tier: "exact", confidence: 0.9, diffAttrs: [], via: "dims" };
    if (exact.length > 1) return null;
    const near = parts.filter((p) => keys.filter((k) => p.dims[k] !== dims[k]).length === 1);
    // Only the last key (width/length) may differ: a different bore or OD never fits.
    const sub = near.filter((p) => p.dims[keys.at(-1)!] !== dims[keys.at(-1)!]);
    if (sub.length === 1) {
      return {
        partId: sub[0]!.id,
        tier: "substitute",
        confidence: 0.5,
        diffAttrs: [keys.at(-1)!],
        via: "dims",
      };
    }
    return null;
  };

  return {
    async match(p) {
      if (p.designation) {
        const exact = aliases.get(normAlias(p.designation));
        const parsed = exact ? undefined : normaliser.parse(p.designation);
        const id = exact ?? (parsed?.kind === "match" ? parsed.partId : undefined);
        const part = id ? normaliser.part(id) : undefined;
        if (part && part.family === p.family) {
          return { partId: part.id, tier: "exact", confidence: 0.95, diffAttrs: [], via: "alias" };
        }
      }
      if (p.dims) {
        const hit = byDims(p.family, p.dims);
        if (hit) return hit;
      }
      if (p.designation && fuzzy) {
        const hit = await fuzzy(p.designation, p.family);
        if (hit && hit.similarity >= FUZZY_MIN) {
          return {
            partId: hit.partId,
            tier: "exact",
            confidence: Math.round(hit.similarity * 0.8 * 1000) / 1000,
            diffAttrs: [],
            via: hit.via,
          };
        }
      }
      return null;
    },
  };
}
