import type { EquivTier, PartFamily } from "@purza/shared";

/** The seeded parts catalogue. Pure data, shared by the DB seed, the golden-set runner and the matcher. */

export interface CatalogPart {
  id: string;
  family: PartFamily;
  /** Canonical designation, brand-agnostic, e.g. "6205-2RS", "A38", "35x52x7". */
  designation: string;
  /** Human label for UIs, e.g. "6205-2RS ball bearing (sealed both sides)". */
  label: string;
  /** mm unless the key says otherwise (length_in). */
  dims: Record<string, number>;
  attrs: Record<string, string>;
}

export interface CatalogAlias {
  partId: string;
  alias: string;
  /** Brand whose naming this alias follows, when it is brand-specific. */
  brand?: string;
}

export interface CatalogXref {
  partId: string;
  equivPartId: string;
  tier: EquivTier;
  note: string;
}

export interface Catalog {
  parts: CatalogPart[];
  aliases: CatalogAlias[];
  xrefs: CatalogXref[];
}

/**
 * Alias key: ASCII letters and digits only, upper-cased. Must stay identical to the SQL generated
 * column part_aliases.alias_norm = upper(regexp_replace(alias, '[^A-Za-z0-9]', '', 'g')).
 */
export const normAlias = (s: string): string => s.replace(/[^A-Za-z0-9]/g, "").toUpperCase();
