"use client";

import type { ReactNode } from "react";
import { AlertTriangle, Inbox, RefreshCw, ShieldAlert, WifiOff } from "lucide-react";
import { cn } from "@/lib/client/cn";
import { useLocale } from "@/lib/client/locale-provider";
import { Button } from "./button";

export function SkeletonBlock({ className }: { className?: string }) {
  return (
    <div
      className={cn("animate-pulse rounded-[var(--radius-input)] bg-ink-700/80", className)}
      aria-hidden="true"
    />
  );
}

export function SkeletonCard({ className }: { className?: string }) {
  return (
    <div className={cn("purza-card space-y-3 p-5", className)} role="status" aria-label="Loading">
      <div className="flex items-center justify-between gap-3">
        <SkeletonBlock className="h-5 w-28 rounded-full" />
        <SkeletonBlock className="h-5 w-16" />
      </div>
      <SkeletonBlock className="h-5 w-3/4" />
      <SkeletonBlock className="h-4 w-1/2" />
      <div className="grid grid-cols-3 gap-2 pt-2">
        <SkeletonBlock className="h-10" />
        <SkeletonBlock className="h-10" />
        <SkeletonBlock className="h-10" />
      </div>
    </div>
  );
}

export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
  icon,
  className,
}: {
  title?: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
  icon?: ReactNode;
  className?: string;
}) {
  const { t } = useLocale();
  return (
    <div
      className={cn(
        "purza-card flex flex-col items-center justify-center px-6 py-10 text-center",
        className,
      )}
    >
      <div className="flex h-11 w-11 items-center justify-center rounded-full border border-border-subtle bg-elevated text-fg-muted">
        {icon ?? <Inbox className="h-5 w-5" strokeWidth={1.5} />}
      </div>
      <h3 className="type-h3 mt-3 text-fg">{title ?? t.banners.emptyTitle}</h3>
      {description && <p className="mt-1.5 max-w-sm text-sm text-fg-secondary">{description}</p>}
      {onAction && (
        <Button variant="primary" size="md" onClick={onAction} className="mt-4">
          {actionLabel ?? t.banners.emptyAction}
        </Button>
      )}
    </div>
  );
}

export function ErrorBanner({
  title = "Unable to load data",
  message,
  onRetry,
  className,
}: {
  title?: string;
  message: string;
  onRetry?: () => void;
  className?: string;
}) {
  const { t } = useLocale();
  return (
    <div
      role="alert"
      className={cn(
        "flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-card)] border border-rose-500/60 bg-rose-500/10 px-4 py-3.5",
        className,
      )}
    >
      <div className="flex items-start gap-3">
        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-500" strokeWidth={1.5} />
        <div>
          <p className="text-sm font-semibold text-rose-500">{title}</p>
          <p className="mt-0.5 text-xs text-fg-secondary">{message}</p>
        </div>
      </div>
      {onRetry && (
        <Button
          variant="danger"
          size="sm"
          onClick={onRetry}
          leftIcon={<RefreshCw className="h-3.5 w-3.5" strokeWidth={1.5} />}
        >
          {t.banners.errorRetry}
        </Button>
      )}
    </div>
  );
}

export function SafetyBanner({
  title,
  message,
  className,
}: {
  title?: string;
  message?: string;
  className?: string;
}) {
  const { t } = useLocale();
  return (
    <div
      role="note"
      className={cn(
        "flex items-start gap-3 rounded-[var(--radius-card)] border border-rose-500/60 bg-rose-500/10 p-4",
        className,
      )}
    >
      <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-rose-500" strokeWidth={1.5} />
      <div>
        <p className="text-sm font-semibold text-rose-500">{title ?? t.banners.safetyTitle}</p>
        <p className="mt-0.5 text-xs leading-relaxed text-fg-secondary">
          {message ?? t.banners.safetyBody}
        </p>
      </div>
    </div>
  );
}

export function OfflineBanner({ message, className }: { message?: string; className?: string }) {
  const { t } = useLocale();
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        "flex items-center justify-center gap-2 border-b border-amber-500/40 bg-amber-500/10 px-4 py-2 text-xs font-medium text-fg-amber",
        className,
      )}
    >
      <WifiOff className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} />
      <span>{message ?? t.banners.offline}</span>
    </div>
  );
}
