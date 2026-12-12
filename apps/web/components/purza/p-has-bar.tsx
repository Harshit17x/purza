"use client";

import type { Reason } from "@purza/shared";
import { cn } from "@/lib/client/cn";
import { useLocale } from "@/lib/client/locale-provider";

function barTone(pHas: number): string {
  if (pHas >= 0.75) return "bg-teal-400";
  if (pHas >= 0.45) return "bg-amber-500";
  return "bg-sky-400";
}

export function PHasBar({
  pHas,
  reasons = [],
  compact = false,
  className,
}: {
  pHas: number | null | undefined;
  reasons?: readonly Reason[];
  compact?: boolean;
  className?: string;
}) {
  const { t } = useLocale();
  const isUnknown = pHas === null || pHas === undefined || Number.isNaN(pHas);
  const pct = isUnknown ? 0 : Math.round(Math.max(0, Math.min(1, pHas)) * 100);

  return (
    <div className={cn("space-y-1.5", className)}>
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="text-fg-muted">P(has)</span>
        <span className={cn("type-mono", isUnknown ? "text-fg-muted" : "text-fg")}>
          {isUnknown ? t.controls.unknown : `${pct}%`}
        </span>
      </div>

      <div
        className="h-1.5 w-full overflow-hidden rounded-full bg-elevated"
        role="progressbar"
        aria-label="Stock probability"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={isUnknown ? undefined : pct}
        aria-valuetext={isUnknown ? t.controls.unknown : `${pct}%`}
      >
        {!isUnknown && (
          <div
            className={cn("h-full rounded-full transition-[width] duration-300", barTone(pHas))}
            style={{ width: `${pct}%` }}
          />
        )}
      </div>

      {!compact && reasons.length > 0 && (
        <div className="flex flex-wrap gap-1.5 pt-0.5">
          {reasons.map((r, i) => (
            <span
              key={`${r.signal}-${i}`}
              className="inline-flex items-center gap-1 rounded-[6px] border border-border-subtle bg-deep/70 px-2 py-0.5 text-[11px] text-fg-secondary"
            >
              <span>{r.label}</span>
              <span className="type-mono text-[10px] text-fg-muted">
                +{Math.round(r.weight * 100)}%
              </span>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
