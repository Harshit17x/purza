import { z } from "zod";
import { Id, Unit01 } from "./primitives";
import { PartFamily, StockSource } from "./schemas";

/** Supplier inventory ingest (photo of a paper register, CSV/XLSX, free text). */

/** Rows below this confidence are flagged and never published without a human tap. */
export const REVIEW_THRESHOLD = 0.8;

export const IngestKind = z.enum(["photo", "csv", "text"]);
export type IngestKind = z.infer<typeof IngestKind>;

export const StockUnit = z.enum(["pcs", "set", "mtr"]);
export type StockUnit = z.infer<typeof StockUnit>;

export const PartGuess = z.object({
  family: PartFamily,
  designation: z.string().optional(),
  canonicalPartId: Id.optional(),
});
export type PartGuess = z.infer<typeof PartGuess>;

export const IngestRow = z
  .object({
    rowId: Id,
    /** Exactly what was read, e.g. "6205 ZZ — 4 nos". */
    rawText: z.string(),
    partGuess: PartGuess.nullable(),
    /** null when unreadable. */
    qty: z.number().int().nonnegative().nullable(),
    unit: StockUnit,
    confidence: Unit01,
    needsReview: z.boolean(),
  })
  .superRefine((r, ctx) => {
    if (r.confidence < REVIEW_THRESHOLD && !r.needsReview) {
      ctx.addIssue({
        code: "custom",
        path: ["needsReview"],
        message: "low-confidence rows must be flagged",
      });
    }
  });
export type IngestRow = z.infer<typeof IngestRow>;

/** JSON body for kind "text". Photo/CSV use multipart: fields `kind`, `orgId`, `file`. */
export const IngestTextBody = z.object({
  kind: z.literal("text"),
  orgId: Id,
  text: z.string().min(1),
});
export type IngestTextBody = z.infer<typeof IngestTextBody>;

export const IngestPreview = z.object({
  ingestId: Id,
  orgId: Id,
  kind: IngestKind,
  source: StockSource,
  /** CSV only: source header → field ("qty" | "designation" | "unit" | "ignore"). */
  columnMapping: z.record(z.string(), z.string()).optional(),
  rows: z.array(IngestRow),
});
export type IngestPreview = z.infer<typeof IngestPreview>;

export const IngestCommitBody = z.object({
  ingestId: Id,
  /** Rows not listed are dropped. A row is published only with accept: true. */
  rows: z.array(
    z.object({
      rowId: Id,
      accept: z.boolean(),
      edit: z
        .object({
          canonicalPartId: Id.optional(),
          qty: z.number().int().nonnegative().optional(),
          unit: StockUnit.optional(),
        })
        .optional(),
    }),
  ),
});
export type IngestCommitBody = z.infer<typeof IngestCommitBody>;

export const IngestCommitResult = z.object({
  committed: z.number().int().nonnegative(),
  skipped: z.number().int().nonnegative(),
});
export type IngestCommitResult = z.infer<typeof IngestCommitResult>;
