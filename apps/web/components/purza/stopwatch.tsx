"use client";

import { useEffect, useState } from "react";
import type { DataBasis } from "@purza/shared";
import { Clock } from "lucide-react";
import { cn } from "@/lib/client/cn";
import { formatElapsedMs } from "@/lib/client/format";
import { HonestyPill } from "@/components/ui/badges";

export function Stopwatch({
  startedAt,
  stoppedAt,
  nowIso,
  label,
  basis,
  size = "sm",
  className,
}: {
  startedAt: string;
  stoppedAt?: string | null;
  /** Optional deterministic snapshot timestamp (avoids live ticking on static previews). */
  nowIso?: string;
  label?: string;
  basis?: DataBasis;
  size?: "sm" | "lg";
  className?: string;
}) {
  const startMs = Date.parse(startedAt);
  const fixedEndMs = stoppedAt ? Date.parse(stoppedAt) : nowIso ? Date.parse(nowIso) : null;
  const [liveNowMs, setLiveNowMs] = useState<number | null>(fixedEndMs);

  useEffect(() => {
    if (fixedEndMs !== null) {
      setLiveNowMs(fixedEndMs);
      return;
    }
    setLiveNowMs(Date.now());
    const id = window.setInterval(() => setLiveNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [fixedEndMs]);

  const elapsedMs =
    liveNowMs !== null && !Number.isNaN(startMs) ? Math.max(0, liveNowMs - startMs) : null;
  const display = elapsedMs === null ? "--:--" : formatElapsedMs(elapsedMs);
  const minutesMilestone = elapsedMs !== null ? Math.floor(elapsedMs / 60_000) : 0;

  return (
    <div
      className={cn(
        "inline-flex items-center gap-2 rounded-full border border-border-subtle bg-surface",
        size === "lg" ? "px-4 py-2" : "px-2.5 py-1",
        className,
      )}
    >
      <Clock
        className={cn(
          "shrink-0",
          stoppedAt ? "text-fg-teal" : "text-amber-400",
          size === "lg" ? "h-4 w-4" : "h-3.5 w-3.5",
        )}
        strokeWidth={1.5}
      />
      {label && (
        <span className={cn("text-fg-secondary", size === "lg" ? "text-sm" : "text-xs")}>
          {label}
        </span>
      )}
      <time
        dateTime={startedAt}
        className={cn("type-mono text-fg", size === "lg" ? "text-lg" : "text-xs")}
        aria-live="polite"
        data-minute-milestone={minutesMilestone}
      >
        {display}
      </time>
      {basis && <HonestyPill basis={basis} />}
    </div>
  );
}
