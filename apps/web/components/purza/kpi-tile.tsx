"use client";

import type { KpiMetric, KpiPoint, KpiUnit } from "@purza/shared";
import { Line, LineChart, ResponsiveContainer } from "recharts";
import { cn } from "@/lib/client/cn";
import { HonestyPill } from "@/components/ui/badges";

function formatKpiNumber(value: number, unit: KpiUnit): string {
  switch (unit) {
    case "sec": {
      if (value < 60) return `${Math.round(value)}s`;
      const m = Math.floor(value / 60);
      const s = Math.round(value % 60);
      return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
    }
    case "min":
      return `${Math.round(value)} min`;
    case "ratio":
      return `${Math.round(value * 100)}%`;
    case "days":
      return `${Math.round(value)} d`;
  }
}

export function Sparkline({
  series,
  stroke = "var(--amber-400)",
  className,
}: {
  series: readonly KpiPoint[];
  stroke?: string;
  className?: string;
}) {
  if (series.length < 2) {
    return (
      <div
        className={cn(
          "flex h-11 items-center justify-center rounded-[var(--radius-input)] border border-dashed border-border-subtle text-[11px] text-fg-muted",
          className,
        )}
      >
        Awaiting trend points
      </div>
    );
  }

  return (
    <div className={cn("h-11 w-full", className)} aria-hidden="true">
      <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 220, height: 44 }}>
        <LineChart data={[...series]} margin={{ top: 4, right: 4, bottom: 4, left: 4 }}>
          <Line
            type="monotone"
            dataKey="value"
            stroke={stroke}
            strokeWidth={2}
            dot={false}
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export function KpiTile({ metric, className }: { metric: KpiMetric; className?: string }) {
  const stroke = metric.basis === "measured" ? "var(--teal-400)" : "var(--violet-400)";

  return (
    <div className={cn("purza-card flex flex-col justify-between gap-3 p-4", className)}>
      <div className="flex items-start justify-between gap-2">
        <span className="text-xs font-medium text-fg-secondary">{metric.label}</span>
        <HonestyPill basis={metric.basis} />
      </div>

      <div className="flex items-baseline justify-between gap-3">
        <span className="type-mono text-2xl text-fg">
          {metric.value !== null ? formatKpiNumber(metric.value, metric.unit) : "—"}
        </span>
        <span className="type-mono text-[11px] text-fg-muted">n = {metric.n}</span>
      </div>

      <Sparkline series={metric.series} stroke={stroke} />

      {metric.target !== null && (
        <div className="flex items-center justify-between gap-2 border-t border-border-subtle pt-2 text-xs">
          <HonestyPill basis="target" />
          <span className="type-mono text-fg-secondary">
            ≤ {formatKpiNumber(metric.target, metric.unit)}
          </span>
        </div>
      )}
    </div>
  );
}
