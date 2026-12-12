"use client";

import type { Candidate, OrgType } from "@purza/shared";
import { Building2, Store, Truck, Wrench } from "lucide-react";
import { cn } from "@/lib/client/cn";
import { formatDistance } from "@/lib/client/format";
import { StatusChip } from "@/components/ui/badges";
import { PHasBar } from "./p-has-bar";

const ORG_ICONS: Record<OrgType, typeof Store> = {
  factory: Building2,
  dealer: Store,
  repair_shop: Wrench,
  runner: Truck,
};

const ORG_LABELS: Record<OrgType, string> = {
  factory: "Factory",
  dealer: "Dealer",
  repair_shop: "Repair shop",
  runner: "Runner",
};

export function CandidateRow({
  candidate,
  pHasUnknown = false,
  className,
}: {
  candidate: Candidate;
  /** Allows rendering partial-data state when pHas has not yet been scored. */
  pHasUnknown?: boolean;
  className?: string;
}) {
  const Icon = ORG_ICONS[candidate.orgMasked.type];

  return (
    <div className={cn("purza-card space-y-2.5 p-3.5", className)}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-[6px] border border-border-subtle bg-elevated text-fg-secondary">
            <Icon className="h-3.5 w-3.5" strokeWidth={1.5} />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5 text-xs font-medium text-fg">
              <span>{ORG_LABELS[candidate.orgMasked.type]}</span>
              <span className="text-fg-muted">·</span>
              <span className="type-mono text-fg-secondary">
                {formatDistance(candidate.orgMasked.distanceM)}
              </span>
              <span className="rounded border border-border-subtle bg-deep px-1.5 py-0.5 type-mono text-[10px] text-fg-muted">
                Ring {candidate.ring}
              </span>
            </div>
            <p className="truncate text-xs text-fg-muted">{candidate.orgMasked.areaLabel}</p>
          </div>
        </div>

        {candidate.reply ? (
          <StatusChip status={candidate.reply} />
        ) : candidate.pingedAt ? (
          <StatusChip status="searching" label="Pinged" />
        ) : (
          <StatusChip status="no_reply" label="Queued" />
        )}
      </div>

      <PHasBar pHas={pHasUnknown ? null : candidate.pHas} reasons={candidate.reasons} />
    </div>
  );
}
