import { normAlias, type CatalogAlias } from "../catalog";

/** Exact alias lookup: normalised alias key → part id. One meaning per key, as in the DB. */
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
