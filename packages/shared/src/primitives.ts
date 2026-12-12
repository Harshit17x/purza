import { z } from "zod";

/**
 * Units and primitives used across the contract (CLAUDE.md §5):
 * money = integer paise, distance = metres, time = ISO-8601 UTC ("Z"), shown in IST by the UI.
 */

/** Opaque identifier. Server-generated (uuid in the DB; readable slugs in fixtures). */
export const Id = z.string().min(1).max(128);
export type Id = z.infer<typeof Id>;

/** ISO-8601 UTC timestamp, must end in "Z". */
export const IsoDateTime = z.iso.datetime();
export type IsoDateTime = z.infer<typeof IsoDateTime>;

/** Integer paise (₹1 = 100 paise). */
export const Paise = z.number().int().nonnegative();
export type Paise = z.infer<typeof Paise>;

/** Distance in metres. */
export const Metres = z.number().nonnegative();
export type Metres = z.infer<typeof Metres>;

/** Closed unit interval, used for probabilities, confidences and normalised scores. */
export const Unit01 = z.number().min(0).max(1);
export type Unit01 = z.infer<typeof Unit01>;

export const Lat = z.number().min(-90).max(90);
export const Lon = z.number().min(-180).max(180);

/** Cluster slug, e.g. "hingna_midc". A string, not an enum, so new clusters are not a contract change. */
export const ClusterId = z.string().regex(/^[a-z0-9_]+$/);
export type ClusterId = z.infer<typeof ClusterId>;

/** The honesty label every user-visible number carries (CLAUDE.md §5). */
export const DataBasis = z.enum(["measured", "simulated", "target"]);
export type DataBasis = z.infer<typeof DataBasis>;
