import { z } from "zod";
import { DataBasis, IsoDateTime } from "./primitives";

/** GET /api/kpis — every number carries its basis (measured / simulated / target). */

export const KpiWindow = z.enum(["1h", "24h", "7d", "30d", "all"]);
export type KpiWindow = z.infer<typeof KpiWindow>;

export const KpiUnit = z.enum(["sec", "min", "ratio", "days"]);
export type KpiUnit = z.infer<typeof KpiUnit>;

export const KpiPoint = z.object({ at: IsoDateTime, value: z.number() });
export type KpiPoint = z.infer<typeof KpiPoint>;

export const KpiMetric = z.object({
  label: z.string().min(1),
  /** null when there is no data in the window (n = 0). */
  value: z.number().nullable(),
  unit: KpiUnit,
  /** "measured" = real kpi_events, "simulated" = sim runs. Targets live in `target`. */
  basis: DataBasis.exclude(["target"]),
  /** Sample size behind `value`. */
  n: z.number().int().nonnegative(),
  /** The pilot target from the plan; always labelled "target" in the UI. */
  target: z.number().nullable(),
  /** Ascending by `at`, for sparklines. May be empty. */
  series: z.array(KpiPoint),
});
export type KpiMetric = z.infer<typeof KpiMetric>;

export const KpiSnapshot = z.object({
  window: KpiWindow,
  generatedAt: IsoDateTime,
  metrics: z.object({
    /** Median request → first confirmed offer. North star; target ≤ 600 s. */
    ttfc: KpiMetric,
    /** Median accepted → delivered. */
    partInHand: KpiMetric,
    /** Requests with ≥ 1 confirmed offer / requests. */
    matchRate: KpiMetric,
    /** Replies / pings. */
    responseRate: KpiMetric,
    /** Median ping → reply. */
    medianReply: KpiMetric,
    /** Median age of the stock confirmation among top suppliers. */
    freshness: KpiMetric,
  }),
});
export type KpiSnapshot = z.infer<typeof KpiSnapshot>;
