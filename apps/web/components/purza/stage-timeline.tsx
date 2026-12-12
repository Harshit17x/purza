"use client";

import type { Fulfilment, RequestStatus } from "@purza/shared";
import { Check, AlertTriangle, HelpCircle } from "lucide-react";
import { motion } from "motion/react";
import { cn } from "@/lib/client/cn";
import { useLocale } from "@/lib/client/locale-provider";

const STAGE_KEYS = [
  "message",
  "understand",
  "normalise",
  "find",
  "ask",
  "rank",
  "deliver",
] as const;

/** Maps domain RequestStatus + Fulfilment into the 0–6 stage index of the SOS pipeline. */
export function stageIndexFor(status: RequestStatus, fulfilment?: Fulfilment | null): number {
  switch (status) {
    case "parsing":
      return 1;
    case "needs_info":
      return 1;
    case "searching":
      return 4;
    case "offers":
      return 5;
    case "accepted":
    case "fulfilling":
      return fulfilment?.status === "delivered" ? 6 : 6;
    case "done":
      return 7;
    case "failed":
      return 4;
  }
}

export function StageTimeline({
  status,
  fulfilment,
  className,
}: {
  status: RequestStatus;
  fulfilment?: Fulfilment | null;
  className?: string;
}) {
  const { t } = useLocale();
  const activeIdx = stageIndexFor(status, fulfilment);
  const progressPct = Math.min(100, Math.round((activeIdx / STAGE_KEYS.length) * 100));

  return (
    <div className={cn("purza-card @container p-4", className)}>
      <div className="mb-3 flex items-center justify-between gap-2 text-xs">
        <span className="font-medium text-fg-secondary">SOS Pipeline</span>
        <span className="type-mono text-fg-muted">
          {Math.min(activeIdx, STAGE_KEYS.length)} / {STAGE_KEYS.length}
        </span>
      </div>

      <div className="relative mb-4 h-1.5 overflow-hidden rounded-full bg-elevated">
        <motion.div
          className={cn(
            "h-full rounded-full",
            status === "failed"
              ? "bg-rose-500"
              : status === "done"
                ? "bg-teal-400"
                : "bg-amber-500",
          )}
          initial={false}
          animate={{ width: `${progressPct}%` }}
          transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
        />
      </div>

      <ol className="grid grid-cols-2 gap-2 @md:grid-cols-4 @3xl:grid-cols-7">
        {STAGE_KEYS.map((key, idx) => {
          const isComplete = idx < activeIdx && status !== "failed";
          const isCurrent = idx === activeIdx && status !== "done";
          const isNeedsInfo = status === "needs_info" && idx === 1;
          const isFailed = status === "failed" && idx === activeIdx;

          return (
            <li
              key={key}
              className={cn(
                "flex items-center gap-2 rounded-[var(--radius-input)] border px-2.5 py-2 text-xs transition-colors",
                isFailed
                  ? "border-rose-500/60 bg-rose-500/10 text-rose-500"
                  : isNeedsInfo
                    ? "border-violet-400/60 bg-violet-400/10 text-violet-400"
                    : isCurrent
                      ? "border-amber-500/60 bg-amber-500/10 text-fg-amber"
                      : isComplete
                        ? "border-teal-400/40 bg-teal-400/10 text-fg-teal"
                        : "border-border-subtle bg-deep/50 text-fg-muted",
              )}
            >
              <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full border border-current/40 type-mono text-[10px]">
                {isFailed ? (
                  <AlertTriangle className="h-3 w-3" strokeWidth={1.5} />
                ) : isNeedsInfo ? (
                  <HelpCircle className="h-3 w-3" strokeWidth={1.5} />
                ) : isComplete ? (
                  <Check className="h-3 w-3" strokeWidth={1.75} />
                ) : (
                  idx + 1
                )}
              </span>
              <span className="truncate font-medium">{t.stages[key]}</span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
