"use client";

import { useState } from "react";
import {
  REVIEW_THRESHOLD,
  type IngestCommitBody,
  type IngestPreview,
  type IngestRow,
} from "@purza/shared";
import { AlertTriangle, Check, X } from "lucide-react";
import { cn } from "@/lib/client/cn";
import { useLocale } from "@/lib/client/locale-provider";
import { PartCode } from "@/components/ui/badges";
import { Button } from "@/components/ui/button";

interface RowDraft {
  accept: boolean;
  qty: number;
}

function initialDrafts(rows: readonly IngestRow[]): Record<string, RowDraft> {
  return Object.fromEntries(
    rows.map((r) => [
      r.rowId,
      {
        accept: !r.needsReview && r.confidence >= REVIEW_THRESHOLD && r.partGuess !== null,
        qty: r.qty ?? 1,
      },
    ]),
  );
}

export function LedgerReviewTable({
  preview,
  committing = false,
  onCommit,
  className,
}: {
  preview: IngestPreview;
  committing?: boolean;
  onCommit?: (rows: IngestCommitBody["rows"]) => void;
  className?: string;
}) {
  const { t } = useLocale();
  const [drafts, setDrafts] = useState<Record<string, RowDraft>>(() => initialDrafts(preview.rows));

  const acceptedCount = preview.rows.filter((r) => drafts[r.rowId]?.accept).length;
  const reviewCount = preview.rows.filter(
    (r) => r.needsReview || r.confidence < REVIEW_THRESHOLD,
  ).length;

  const setAccepted = (rowId: string, accept: boolean) => {
    setDrafts((prev) => {
      const curr = prev[rowId] ?? { accept: false, qty: 1 };
      return { ...prev, [rowId]: { ...curr, accept } };
    });
  };

  const setQty = (rowId: string, qty: number) => {
    setDrafts((prev) => {
      const curr = prev[rowId] ?? { accept: false, qty: 1 };
      return { ...prev, [rowId]: { ...curr, qty: Math.max(0, qty) } };
    });
  };

  const handleCommit = () => {
    if (!onCommit) return;
    onCommit(
      preview.rows.map((r) => {
        const d = drafts[r.rowId];
        return {
          rowId: r.rowId,
          accept: Boolean(d?.accept),
          ...(d && d.qty !== r.qty ? { edit: { qty: d.qty } } : {}),
        };
      }),
    );
  };

  return (
    <div className={cn("purza-card overflow-hidden", className)}>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-subtle px-5 py-4">
        <div>
          <h3 className="type-h3 text-fg">Register Review</h3>
          <p className="mt-0.5 text-xs text-fg-muted">
            {preview.rows.length} rows extracted ·{" "}
            <span className="text-orange-400">{reviewCount} require tap confirmation</span> (under{" "}
            {Math.round(REVIEW_THRESHOLD * 100)}% confidence)
          </p>
        </div>

        {onCommit && (
          <Button
            variant="primary"
            size="sm"
            loading={committing}
            disabled={acceptedCount === 0}
            onClick={handleCommit}
          >
            {t.supplier.publishRows} ({acceptedCount})
          </Button>
        )}
      </div>

      <div className="@container divide-y divide-border-subtle">
        {preview.rows.map((row) => {
          const flagged = row.needsReview || row.confidence < REVIEW_THRESHOLD;
          const draft = drafts[row.rowId] ?? { accept: false, qty: row.qty ?? 1 };
          const confPct = Math.round(row.confidence * 100);

          return (
            <div
              key={row.rowId}
              className={cn(
                "grid grid-cols-1 gap-3 px-5 py-3.5 @2xl:grid-cols-[minmax(160px,1.25fr)_minmax(140px,1.1fr)_auto_minmax(120px,0.85fr)_auto] @2xl:items-center",
                flagged && "bg-orange-400/5",
              )}
            >
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  {flagged && (
                    <AlertTriangle
                      className="h-3.5 w-3.5 shrink-0 text-orange-400"
                      strokeWidth={1.5}
                    />
                  )}
                  <span className="truncate type-mono text-xs text-fg">{row.rawText}</span>
                </div>
                <span className="whitespace-nowrap text-[11px] text-fg-muted">Row {row.rowId}</span>
              </div>

              <div className="min-w-0">
                {row.partGuess ? (
                  <div className="flex flex-wrap items-center gap-1.5">
                    {row.partGuess.designation ? (
                      <PartCode code={row.partGuess.designation} size="sm" />
                    ) : (
                      <span className="type-mono text-xs text-fg-secondary">
                        {row.partGuess.family}
                      </span>
                    )}
                    <span className="text-[11px] text-fg-muted">{row.partGuess.family}</span>
                  </div>
                ) : (
                  <span className="text-xs italic text-orange-400">
                    Unreadable — confirm or skip
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4 @2xl:contents">
                <div className="flex items-center gap-1.5">
                  <label className="sr-only" htmlFor={`qty-${preview.ingestId}-${row.rowId}`}>
                    Quantity for {row.rawText}
                  </label>
                  <input
                    id={`qty-${preview.ingestId}-${row.rowId}`}
                    type="number"
                    min={0}
                    value={draft.qty}
                    onChange={(e) => setQty(row.rowId, Number(e.target.value))}
                    className="w-16 rounded-[var(--radius-input)] border border-border-subtle bg-elevated px-2 py-1 type-mono text-xs text-fg"
                  />
                  <span className="text-xs text-fg-muted">{row.unit}</span>
                </div>

                <div className="min-w-[116px] flex-1 space-y-1 @2xl:min-w-0">
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="text-fg-muted">Confidence</span>
                    <span className={cn("type-mono", flagged ? "text-orange-400" : "text-fg-teal")}>
                      {confPct}%
                    </span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-elevated">
                    <div
                      className={cn(
                        "h-full rounded-full",
                        flagged ? "bg-orange-400" : "bg-teal-400",
                      )}
                      style={{ width: `${confPct}%` }}
                    />
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    aria-pressed={draft.accept}
                    onClick={() => setAccepted(row.rowId, true)}
                    className={cn(
                      "inline-flex items-center gap-1 rounded-[var(--radius-button)] border px-2.5 py-1.5 text-xs font-medium transition-colors",
                      draft.accept
                        ? "border-teal-400/60 bg-teal-400/15 text-fg-teal"
                        : "border-border-subtle bg-surface text-fg-secondary hover:border-amber-500/40",
                    )}
                  >
                    <Check className="h-3.5 w-3.5" strokeWidth={1.75} />
                    <span>Confirm</span>
                  </button>
                  <button
                    type="button"
                    aria-pressed={!draft.accept}
                    onClick={() => setAccepted(row.rowId, false)}
                    aria-label={`Skip row ${row.rowId}`}
                    className={cn(
                      "inline-flex items-center justify-center rounded-[var(--radius-button)] border p-1.5 text-xs transition-colors",
                      !draft.accept
                        ? "border-border-subtle bg-elevated text-fg"
                        : "border-border-subtle bg-surface text-fg-muted hover:text-fg",
                    )}
                  >
                    <X className="h-3.5 w-3.5" strokeWidth={1.5} />
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
