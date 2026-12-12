"use client";

import { useState, type ReactNode } from "react";
import { MoveHorizontal } from "lucide-react";
import { cn } from "@/lib/client/cn";

export function BeforeAfterSlider({
  beforeTitle = "Before · Handwritten register",
  afterTitle = "After · Structured stock",
  before,
  after,
  initialPct = 50,
  className,
}: {
  beforeTitle?: string;
  afterTitle?: string;
  before: ReactNode;
  after: ReactNode;
  initialPct?: number;
  className?: string;
}) {
  const [pct, setPct] = useState(initialPct);

  return (
    <div className={cn("purza-card overflow-hidden", className)}>
      <div className="flex items-center justify-between gap-2 border-b border-border-subtle px-4 py-2.5 text-xs">
        <span className="min-w-0 truncate font-medium text-fg-secondary">{beforeTitle}</span>
        <span className="shrink-0 type-mono text-fg-muted">{pct}%</span>
        <span className="min-w-0 truncate text-right font-medium text-fg-teal">{afterTitle}</span>
      </div>

      <div className="relative select-none overflow-hidden">
        <div className="p-4">{after}</div>

        <div
          className="absolute inset-0 overflow-hidden bg-deep"
          style={{ clipPath: `inset(0 ${100 - pct}% 0 0)` }}
          aria-hidden="true"
        >
          <div className="p-4">{before}</div>
        </div>

        <div
          className="pointer-events-none absolute inset-y-0 w-0.5 bg-amber-500"
          style={{ left: `${pct}%` }}
          aria-hidden="true"
        >
          <span className="absolute top-1/2 -left-4 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full border border-amber-500 bg-ink-900 text-amber-400 shadow">
            <MoveHorizontal className="h-4 w-4" strokeWidth={1.5} />
          </span>
        </div>

        <input
          type="range"
          min={5}
          max={95}
          value={pct}
          aria-label="Compare raw register before and structured inventory after"
          onChange={(e) => setPct(Number(e.target.value))}
          className="absolute inset-0 h-full w-full cursor-ew-resize opacity-0"
        />
      </div>
    </div>
  );
}
