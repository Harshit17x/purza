"use client";

import type { PartRequest } from "@purza/shared";
import { HelpCircle, Image as ImageIcon, Mic, MessageSquareText } from "lucide-react";
import { cn } from "@/lib/client/cn";
import { formatIstTime } from "@/lib/client/format";
import { PartCode, StatusChip } from "@/components/ui/badges";
import { Stopwatch } from "./stopwatch";

const DEVANAGARI_RE = /[\u0900-\u097F]/;

const INPUT_ICONS = {
  text: MessageSquareText,
  voice: Mic,
  photo: ImageIcon,
} as const;

export function RequestCard({
  request,
  selected = false,
  onSelect,
  nowIso,
  className,
}: {
  request: PartRequest;
  selected?: boolean;
  onSelect?: (id: string) => void;
  nowIso?: string;
  className?: string;
}) {
  const InputIcon = INPUT_ICONS[request.raw.kind];
  const rawLabel =
    request.raw.text ??
    (request.raw.kind === "voice" ? "Voice note incoming…" : "Part photo uploaded");
  const hasDevanagari = DEVANAGARI_RE.test(rawLabel);
  const stoppedAt =
    request.status === "done" || request.status === "failed" ? request.createdAt : undefined;

  const content = (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {request.urgency === "line_down" && <StatusChip status="line_down" />}
          <StatusChip status={request.status} />
        </div>
        <Stopwatch startedAt={request.createdAt} stoppedAt={stoppedAt} nowIso={nowIso} size="sm" />
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        {request.parsed?.designation ? (
          <PartCode code={request.parsed.designation} dims={request.parsed.dims} size="sm" />
        ) : (
          <span className="type-mono text-xs text-violet-400">
            {request.parsed ? request.parsed.family : "Parsing message…"}
          </span>
        )}
        {request.parsed && (
          <span className="type-mono text-xs text-fg-muted">×{request.parsed.qty}</span>
        )}
      </div>

      <div className="mt-2.5 flex items-start gap-2">
        <InputIcon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-fg-muted" strokeWidth={1.5} />
        <p
          className={cn(
            "line-clamp-2 text-xs text-fg-secondary",
            hasDevanagari && "type-devanagari leading-relaxed",
          )}
        >
          {rawLabel}
        </p>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-border-subtle pt-2.5 text-[11px] text-fg-muted">
        <span className="type-mono">{request.location.clusterId}</span>
        {request.missingQuestions.length > 0 ? (
          <span className="inline-flex items-center gap-1 text-violet-400">
            <HelpCircle className="h-3 w-3" strokeWidth={1.5} />
            <span>Needs reply</span>
          </span>
        ) : (
          <span className="type-mono">{formatIstTime(request.createdAt)}</span>
        )}
      </div>
    </>
  );

  if (onSelect) {
    return (
      <button
        type="button"
        onClick={() => onSelect(request.id)}
        aria-pressed={selected}
        className={cn(
          "purza-card w-full p-4 text-left",
          selected && "border-amber-500/70 bg-elevated",
          className,
        )}
      >
        {content}
      </button>
    );
  }

  return (
    <article className={cn("purza-card p-4", selected && "border-amber-500/70", className)}>
      {content}
    </article>
  );
}
