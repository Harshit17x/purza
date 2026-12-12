"use client";

import type {
  CandidateReply,
  DataBasis,
  EquivTier,
  FulfilmentStatus,
  OfferStatus,
  PartCondition,
  RequestStatus,
  Trust,
} from "@purza/shared";
import { ShieldCheck, Star } from "lucide-react";
import { cn } from "@/lib/client/cn";
import { useLocale } from "@/lib/client/locale-provider";

const HONESTY_CLASSES: Record<DataBasis, string> = {
  simulated: "border-violet-400/70 text-violet-400",
  measured: "border-teal-400/70 text-fg-teal",
  target: "border-amber-500/70 text-fg-amber",
};

export function HonestyPill({ basis, className }: { basis: DataBasis; className?: string }) {
  const { t } = useLocale();
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2 py-0.5 type-mono text-[10px] uppercase tracking-wider whitespace-nowrap",
        HONESTY_CLASSES[basis],
        className,
      )}
    >
      {t.honesty[basis]}
    </span>
  );
}

export function PartCode({
  code,
  dims,
  size = "md",
  className,
}: {
  code: string;
  dims?: Record<string, number>;
  size?: "sm" | "md";
  className?: string;
}) {
  const dimsText = dims && Object.keys(dims).length > 0 ? Object.values(dims).join("×") : undefined;

  return (
    <span
      className={cn(
        "part-chip whitespace-nowrap",
        size === "sm" && "px-1.5 py-0.5 text-xs",
        className,
      )}
    >
      <span>{code}</span>
      {dimsText && <span className="text-fg-muted">· {dimsText} mm</span>}
    </span>
  );
}

const TIER_STYLES: Record<EquivTier, { dot: string; box: string }> = {
  exact: {
    dot: "bg-teal-400",
    box: "border-teal-400/50 bg-teal-400/10 text-fg-teal",
  },
  interchangeable: {
    dot: "bg-amber-500",
    box: "border-amber-500/50 bg-amber-500/10 text-fg-amber",
  },
  substitute: {
    dot: "bg-orange-400",
    box: "border-orange-400/50 bg-orange-400/10 text-orange-400",
  },
};

export function TierBadge({ tier, className }: { tier: EquivTier; className?: string }) {
  const { t } = useLocale();
  const style = TIER_STYLES[tier];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap",
        style.box,
        className,
      )}
    >
      <span className={cn("h-1.5 w-1.5 rounded-full", style.dot)} aria-hidden="true" />
      <span>{t.tiers[tier]}</span>
    </span>
  );
}

const CONDITION_CLASSES: Record<PartCondition, string> = {
  new: "border-border-subtle bg-elevated text-fg",
  surplus: "border-sky-400/40 bg-sky-400/10 text-sky-400",
  used: "border-orange-400/40 bg-orange-400/10 text-orange-400",
  refurb: "border-violet-400/40 bg-violet-400/10 text-violet-400",
};

export function ConditionBadge({
  condition,
  className,
}: {
  condition: PartCondition;
  className?: string;
}) {
  const { t } = useLocale();
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap",
        CONDITION_CLASSES[condition],
        className,
      )}
    >
      {t.conditions[condition]}
    </span>
  );
}

export type AnyStatus =
  RequestStatus | "line_down" | CandidateReply | FulfilmentStatus | OfferStatus;

const STATUS_STYLE_MAP: Record<AnyStatus, { cls: string; fallbackLabel: string }> = {
  line_down: {
    cls: "border-rose-500/50 bg-rose-500/15 text-rose-500",
    fallbackLabel: "LINE DOWN",
  },
  failed: {
    cls: "border-rose-500/50 bg-rose-500/15 text-rose-500",
    fallbackLabel: "No match",
  },
  parsing: {
    cls: "border-violet-400/50 bg-violet-400/10 text-violet-400",
    fallbackLabel: "Parsing",
  },
  needs_info: {
    cls: "border-violet-400/50 bg-violet-400/10 text-violet-400",
    fallbackLabel: "Needs info",
  },
  searching: {
    cls: "border-sky-400/50 bg-sky-400/10 text-sky-400",
    fallbackLabel: "Searching",
  },
  assigned: {
    cls: "border-sky-400/50 bg-sky-400/10 text-sky-400",
    fallbackLabel: "Rider assigned",
  },
  picked: {
    cls: "border-sky-400/50 bg-sky-400/10 text-sky-400",
    fallbackLabel: "In transit",
  },
  offers: {
    cls: "border-amber-500/50 bg-amber-500/10 text-fg-amber",
    fallbackLabel: "Offers ready",
  },
  open: {
    cls: "border-amber-500/50 bg-amber-500/10 text-fg-amber",
    fallbackLabel: "Open",
  },
  price: {
    cls: "border-teal-400/50 bg-teal-400/10 text-fg-teal",
    fallbackLabel: "Price sent",
  },
  have: {
    cls: "border-teal-400/50 bg-teal-400/10 text-fg-teal",
    fallbackLabel: "Have it",
  },
  accepted: {
    cls: "border-teal-400/50 bg-teal-400/10 text-fg-teal",
    fallbackLabel: "Accepted",
  },
  fulfilling: {
    cls: "border-teal-400/50 bg-teal-400/10 text-fg-teal",
    fallbackLabel: "Fulfilling",
  },
  done: {
    cls: "border-teal-400/60 bg-teal-400/15 text-fg-teal",
    fallbackLabel: "Delivered",
  },
  delivered: {
    cls: "border-teal-400/60 bg-teal-400/15 text-fg-teal",
    fallbackLabel: "Delivered",
  },
  dont_have: {
    cls: "border-border-subtle bg-elevated text-fg-muted",
    fallbackLabel: "Don't have",
  },
  no_reply: {
    cls: "border-border-subtle bg-elevated text-fg-muted",
    fallbackLabel: "No reply",
  },
  released: {
    cls: "border-border-subtle bg-elevated text-fg-muted",
    fallbackLabel: "Released",
  },
};

export function StatusChip({
  status,
  label,
  className,
}: {
  status: AnyStatus;
  label?: string;
  className?: string;
}) {
  const { t } = useLocale();
  const entry = STATUS_STYLE_MAP[status];
  const localized =
    status in t.status ? t.status[status as keyof typeof t.status] : entry.fallbackLabel;

  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap",
        entry.cls,
        className,
      )}
    >
      {label ?? localized}
    </span>
  );
}

export function TrustMeter({
  trust,
  compact = false,
  className,
}: {
  trust: Trust;
  compact?: boolean;
  className?: string;
}) {
  const { t } = useLocale();
  const stars = (trust.score * 5).toFixed(1);

  return (
    <div className={cn("inline-flex flex-wrap items-center gap-x-2 gap-y-1 text-xs", className)}>
      <span className="inline-flex items-center gap-1 whitespace-nowrap font-medium text-fg">
        <Star className="h-3.5 w-3.5 text-amber-400" strokeWidth={1.5} />
        <span className="type-mono">{stars}</span>
      </span>
      <span className="whitespace-nowrap text-fg-muted">
        ({trust.fills} {trust.fills === 1 ? "fill" : "fills"})
      </span>
      {!compact && trust.gstVerified && (
        <span className="inline-flex items-center gap-1 whitespace-nowrap font-medium text-fg-teal">
          <ShieldCheck className="h-3.5 w-3.5" strokeWidth={1.5} />
          <span>{t.controls.gstVerified}</span>
        </span>
      )}
    </div>
  );
}
