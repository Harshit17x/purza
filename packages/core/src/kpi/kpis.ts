import type { KpiMetric, KpiSnapshot, KpiWindow } from "@purza/shared";

/**
 * KPIs from raw timestamps. Pure: the DB layer loads rows, this computes medians, rates and
 * hourly/daily series. Simulated runs play on a faster clock, so their durations are scaled back to
 * scenario time with each request's clock speed. Measured and simulated data are never mixed: the
 * snapshot uses measured data when any exists in the window, otherwise simulated, and says which.
 */

export interface KpiRequestRow {
  id: string;
  createdAt: Date;
  basis: "measured" | "simulated";
  clockSpeed: number;
  firstPing?: Date | undefined;
  firstConfirm?: Date | undefined;
  accepted?: Date | undefined;
  delivered?: Date | undefined;
}

export interface KpiCandidateRow {
  requestId: string;
  pingedAt: Date;
  repliedAt?: Date | undefined;
}

export interface KpiInput {
  window: KpiWindow;
  now: Date;
  requests: KpiRequestRow[];
  candidates: KpiCandidateRow[];
  /** Age in days of each published, in-stock inventory confirmation. */
  stockAgesDays: number[];
}

export const KPI_TARGETS = {
  ttfc: 600,
  partInHand: 120,
  matchRate: 0.7,
  responseRate: 0.6,
  medianReply: 240,
  freshness: 14,
} as const;

export const WINDOW_MS: Record<KpiWindow, number | null> = {
  "1h": 3_600_000,
  "24h": 86_400_000,
  "7d": 7 * 86_400_000,
  "30d": 30 * 86_400_000,
  all: null,
};

export function median(xs: number[]): number | null {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
}

const round = (x: number | null, unit: KpiMetric["unit"]) =>
  x === null ? null : unit === "ratio" ? Math.round(x * 1000) / 1000 : Math.round(x * 10) / 10;

type Agg = (reqs: KpiRequestRow[], cands: KpiCandidateRow[]) => { value: number | null; n: number };

const span = (a: Date | undefined, b: Date | undefined, speed: number) =>
  a && b ? ((b.getTime() - a.getTime()) / 1000) * speed : undefined;

const medianOf =
  (pick: (r: KpiRequestRow) => number | undefined): Agg =>
  (reqs) => {
    const xs = reqs.map(pick).filter((x): x is number => x !== undefined && x >= 0);
    return { value: median(xs), n: xs.length };
  };

const AGG = {
  ttfc: medianOf((r) => span(r.createdAt, r.firstConfirm, r.clockSpeed)),
  partInHand: medianOf((r) => {
    const s = span(r.createdAt, r.delivered, r.clockSpeed);
    return s === undefined ? undefined : s / 60;
  }),
  matchRate: ((reqs) => {
    const asked = reqs.filter((r) => r.firstPing);
    return {
      value: asked.length ? asked.filter((r) => r.firstConfirm).length / asked.length : null,
      n: asked.length,
    };
  }) as Agg,
  responseRate: ((_reqs, cands) => ({
    value: cands.length ? cands.filter((c) => c.repliedAt).length / cands.length : null,
    n: cands.length,
  })) as Agg,
};

function bucketMs(window: KpiWindow): number {
  return window === "1h" ? 600_000 : window === "24h" ? 3_600_000 : 86_400_000;
}

export function computeKpis(input: KpiInput): KpiSnapshot {
  const from =
    WINDOW_MS[input.window] === null ? 0 : input.now.getTime() - WINDOW_MS[input.window]!;
  const inWindow = input.requests.filter(
    (r) => r.createdAt.getTime() >= from && r.createdAt <= input.now,
  );
  const basis: "measured" | "simulated" = inWindow.some((r) => r.basis === "measured")
    ? "measured"
    : "simulated";
  const reqs = inWindow.filter((r) => r.basis === basis);
  const ids = new Set(reqs.map((r) => r.id));
  const speed = new Map(reqs.map((r) => [r.id, r.clockSpeed]));
  const cands = input.candidates.filter((c) => ids.has(c.requestId));

  const replyAgg: Agg = (rs, cs) => {
    const own = new Set(rs.map((r) => r.id));
    const xs = cs
      .filter((c) => own.has(c.requestId) && c.repliedAt)
      .map((c) => span(c.pingedAt, c.repliedAt, speed.get(c.requestId) ?? 1)!)
      .filter((x) => x >= 0);
    return { value: median(xs), n: xs.length };
  };

  const step = bucketMs(input.window);
  const start = reqs.length
    ? Math.min(...reqs.map((r) => r.createdAt.getTime()))
    : input.now.getTime();
  const buckets: { at: Date; reqs: KpiRequestRow[]; cands: KpiCandidateRow[] }[] = [];
  for (
    let t = Math.floor(start / step) * step;
    t <= input.now.getTime() && buckets.length < 200;
    t += step
  ) {
    const br = reqs.filter((r) => r.createdAt.getTime() >= t && r.createdAt.getTime() < t + step);
    const bid = new Set(br.map((r) => r.id));
    buckets.push({ at: new Date(t), reqs: br, cands: cands.filter((c) => bid.has(c.requestId)) });
  }

  const metric = (label: string, unit: KpiMetric["unit"], target: number, agg: Agg): KpiMetric => {
    const all = agg(reqs, cands);
    return {
      label,
      value: all.n ? round(all.value, unit) : null,
      unit,
      basis,
      n: all.n,
      target,
      series: buckets
        .map((b) => ({ at: b.at.toISOString(), r: agg(b.reqs, b.cands) }))
        .filter((p) => p.r.n > 0 && p.r.value !== null)
        .map((p) => ({ at: p.at, value: round(p.r.value, unit)! })),
    };
  };

  const ages = input.stockAgesDays.filter((d) => d >= 0);
  return {
    window: input.window,
    generatedAt: input.now.toISOString(),
    metrics: {
      ttfc: metric("Time to first confirmed offer (median)", "sec", KPI_TARGETS.ttfc, AGG.ttfc),
      partInHand: metric(
        "Time to part in hand (median)",
        "min",
        KPI_TARGETS.partInHand,
        AGG.partInHand,
      ),
      matchRate: metric("Match rate", "ratio", KPI_TARGETS.matchRate, AGG.matchRate),
      responseRate: metric(
        "Supplier response rate",
        "ratio",
        KPI_TARGETS.responseRate,
        AGG.responseRate,
      ),
      medianReply: metric("Median supplier reply time", "sec", KPI_TARGETS.medianReply, replyAgg),
      freshness: {
        label: "Inventory freshness (median age)",
        value: ages.length ? round(median(ages), "days") : null,
        unit: "days",
        // Stock ages come from the live inventory table, which demo data also fills.
        basis,
        n: ages.length,
        target: KPI_TARGETS.freshness,
        series: [],
      },
    },
  };
}
