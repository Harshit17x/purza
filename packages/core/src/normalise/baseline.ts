import { BEARING_BASES, normAlias, type CatalogAlias } from "../catalog";

/**
 * Phase 1 baseline: exact alias lookup over runs of adjacent tokens, longest run first.
 * A bare bearing number (e.g. "6205") with no closure suffix asks a question instead of guessing.
 * The Phase 2 normaliser (designation parser, dimensions, trigram, vector) replaces this.
 */

export type MatchResult =
  | { kind: "match"; partId: string; matched: string }
  | { kind: "ask"; base: string }
  | { kind: "none" };

export type AliasIndex = Map<string, string>;

export function buildAliasIndex(aliases: CatalogAlias[]): AliasIndex {
  const index: AliasIndex = new Map();
  for (const a of aliases) {
    const key = normAlias(a.alias);
    const existing = index.get(key);
    if (existing && existing !== a.partId)
      throw new Error(`alias ${key} maps to ${existing} and ${a.partId}`);
    index.set(key, a.partId);
  }
  return index;
}

const MAX_RUN = 5;
const BASES = new Set(BEARING_BASES);

export function tokenize(text: string): string[] {
  return text
    .toUpperCase()
    .split(/[^A-Z0-9]+/)
    .filter(Boolean);
}

export function matchBaseline(text: string, index: AliasIndex): MatchResult {
  const tokens = tokenize(text);
  for (let len = Math.min(MAX_RUN, tokens.length); len >= 1; len--) {
    for (let i = 0; i + len <= tokens.length; i++) {
      const key = tokens.slice(i, i + len).join("");
      const partId = index.get(key);
      if (partId) return { kind: "match", partId, matched: key };
    }
  }
  const base = tokens.find((t) => BASES.has(t));
  return base ? { kind: "ask", base } : { kind: "none" };
}
