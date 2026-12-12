import type { KpiMetric, KpiSnapshot, KpiWindow } from "@purza/shared";
import { at } from "./geo";

/**
 * PLACEHOLDER KPI values for building the UI only. They are not the result of any run, so `basis` is
 * "simulated" and `n` is small. Never screenshot these for the deck. Real numbers come from /api/kpis.
 * The `target` values are the pilot targets from the plan (02_Problem2_Purza_Plan.md §KPIs).
 */

const SERIES_T0 = "2026-12-15T00:00:00Z";
const HOUR = 3_600_000;

function metric(
  label: string,
  unit: KpiMetric["unit"],
  target: number | null,
  values: number[],
  n: number,
): KpiMetric {
  return {
    label,
    value: values.at(-1) ?? null,
    unit,
    basis: "simulated",
    n,
    target,
    series: values.map((value, i) => ({ at: at(SERIES_T0, i * HOUR), value })),
  };
}

export function kpiSnapshot(
  window: KpiWindow = "24h",
  generatedAt = "2026-12-15T05:00:00Z",
): KpiSnapshot {
  return {
    window,
    generatedAt,
    metrics: {
      ttfc: metric(
        "Time to first confirmed offer (median)",
        "sec",
        600,
        [540, 505, 470, 488, 430, 415],
        6,
      ),
      partInHand: metric("Time to part in hand (median)", "min", 120, [95, 88, 92, 80, 76, 74], 4),
      matchRate: metric("Match rate", "ratio", 0.7, [0.6, 0.67, 0.71, 0.75, 0.75, 0.78], 9),
      responseRate: metric(
        "Supplier response rate",
        "ratio",
        0.6,
        [0.52, 0.55, 0.58, 0.6, 0.63, 0.64],
        44,
      ),
      medianReply: metric(
        "Median supplier reply time",
        "sec",
        240,
        [260, 250, 231, 225, 214, 210],
        28,
      ),
      freshness: metric(
        "Inventory freshness (median age)",
        "days",
        14,
        [19, 18, 17, 15, 13, 12],
        12,
      ),
    },
  };
}

/** For the empty state: no data in the window. */
export function emptyKpiSnapshot(
  window: KpiWindow = "1h",
  generatedAt = "2026-12-15T05:00:00Z",
): KpiSnapshot {
  const empty = kpiSnapshot(window, generatedAt);
  for (const m of Object.values(empty.metrics)) {
    m.value = null;
    m.n = 0;
    m.series = [];
  }
  return empty;
}
