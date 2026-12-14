"use client";

import type { Candidate, EquivTier, Offer, OrgDirectoryEntry, RequestStatus } from "@purza/shared";
import { useQuery } from "@tanstack/react-query";
import { motion } from "motion/react";
import { useEffect, useState } from "react";
import { fetchOrgs } from "@/lib/client/api";
import { cn } from "@/lib/client/cn";
import { formatDistance, formatPaise } from "@/lib/client/format";
import { useLocale } from "@/lib/client/locale-provider";

/** Fills {name} placeholders in a translated string. */
export function fill(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? `{${k}}`));
}

/** Current time, re-rendered every `ms` while `active`. */
export function useNow(ms = 1000, active = true): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), ms);
    return () => window.clearInterval(id);
  }, [ms, active]);
  return now;
}

/** The (demo) supplier directory, for map positions. Shared cache with the control room. */
export function useOrgs(): OrgDirectoryEntry[] {
  const q = useQuery({ queryKey: ["orgs", "all"], queryFn: () => fetchOrgs() });
  return q.data?.orgs ?? [];
}

const STATUS_STYLE: Record<RequestStatus, string> = {
  parsing: "bg-violet-soft",
  needs_info: "bg-pink-soft",
  searching: "bg-sky-soft",
  offers: "bg-orange-soft",
  accepted: "bg-lime",
  fulfilling: "bg-lime",
  done: "bg-teal",
  failed: "bg-rose text-white",
};
const LIVE_STATUSES: RequestStatus[] = ["parsing", "needs_info", "searching", "offers"];

export function StatusChip({ status, className }: { status: RequestStatus; className?: string }) {
  const { t } = useLocale();
  return (
    <span
      className={cn(
        "status-pill inline-flex items-center gap-1.5 rounded-full border-[1.5px] border-ink px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap",
        STATUS_STYLE[status],
        className,
      )}
    >
      {LIVE_STATUSES.includes(status) && (
        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-ink" aria-hidden />
      )}
      {t.live.status[status]}
    </span>
  );
}

const TIER_STYLE: Record<EquivTier, string> = {
  exact: "bg-lime",
  interchangeable: "bg-sky-soft",
  substitute: "bg-orange-soft",
};

export function TierPill({ tier }: { tier: EquivTier }) {
  const { t } = useLocale();
  return (
    <span
      className={cn(
        "rounded-full border-[1.5px] border-ink px-2 py-0.5 text-[0.7rem] font-semibold",
        TIER_STYLE[tier],
      )}
    >
      {t.live.tier[tier]}
    </span>
  );
}

/** One supplier offer. Identity stays masked until the offer is accepted. */
export function OfferCard({
  offer,
  best = false,
  onAccept,
  busy = false,
}: {
  offer: Offer;
  best?: boolean;
  onAccept?: () => void;
  busy?: boolean;
}) {
  const { t } = useLocale();
  const accepted = offer.status === "accepted";
  const released = offer.status === "released";
  return (
    <motion.article
      layout
      initial={{ opacity: 0, y: 16, scale: 0.97 }}
      animate={{ opacity: released ? 0.45 : 1, y: 0, scale: 1 }}
      transition={{ type: "spring", stiffness: 260, damping: 24 }}
      className={cn(
        "relative rounded-2xl border-[1.5px] border-ink p-4",
        accepted ? "bg-lime-soft shadow-[var(--shadow-pop)]" : "bg-cream",
      )}
    >
      <div className="flex flex-wrap items-center gap-2">
        <TierPill tier={offer.partTier} />
        {best && !released && !accepted && (
          <span className="rounded-full bg-ink px-2 py-0.5 text-[0.7rem] font-semibold text-paper">
            ★ {t.live.best}
          </span>
        )}
        {accepted && (
          <span className="ml-auto text-sm font-semibold text-teal-deep">✓ {t.live.accepted}</span>
        )}
        {released && <span className="ml-auto text-sm text-ink-2">{t.live.released}</span>}
      </div>

      <div className="offer-price mt-3 flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <p className="font-semibold">{offer.partLabel}</p>
          <p className="text-sm text-ink-2">
            {t.live.condition[offer.condition]} · × {offer.qty}
          </p>
        </div>
        <p className="shrink-0 text-right">
          {offer.pricePaise !== undefined ? (
            <>
              <span className="display text-2xl tabular">{formatPaise(offer.pricePaise)}</span>
              <span className="ml-1 text-xs text-ink-2">{t.live.perPc}</span>
              <span className="block text-sm font-bold text-teal-deep">
                × {offer.qty} = {formatPaise(offer.pricePaise * offer.qty)}
              </span>
            </>
          ) : (
            <span className="text-sm text-ink-2">{t.live.priceOnAsk}</span>
          )}
        </p>
      </div>

      <div className="mt-3 space-y-0.5 text-sm text-ink-2">
        <p>
          <span className="font-semibold text-ink">
            {fill(t.live.readyIn, { n: offer.etaMin })}
          </span>
          {" · "}
          {formatDistance(offer.orgMasked.distanceM)} {t.live.away}
        </p>
        {offer.orgRevealed ? (
          <p className="font-semibold text-ink">
            {offer.orgRevealed.name} · {offer.orgRevealed.addressLabel}
          </p>
        ) : (
          <p>
            {t.live.orgType[offer.orgMasked.type]} · {offer.orgMasked.areaLabel}
          </p>
        )}
        <p>
          ★ {(offer.trust.score * 5).toFixed(1)} · {fill(t.live.fills, { n: offer.trust.fills })}
          {offer.trust.gstVerified && ` · ${t.live.gst}`}
        </p>
      </div>

      {onAccept && offer.status === "open" && (
        <button
          type="button"
          onClick={onAccept}
          disabled={busy}
          className="pop mt-4 w-full rounded-full bg-orange py-2 font-semibold transition-transform hover:-translate-y-0.5 disabled:opacity-50"
        >
          {t.live.accept}
        </button>
      )}
    </motion.article>
  );
}

const REPLY_STYLE = {
  have: "bg-lime",
  price: "bg-lime",
  dont_have: "bg-paper-2 text-ink-2",
  no_reply: "bg-paper-2 text-ink-2",
} as const;

/** A supplier Purza asked: chance they have it, why, and what they said. */
export function CandidateRow({ c }: { c: Candidate }) {
  const { t } = useLocale();
  const pct = Math.round(c.pHas * 100);
  return (
    <motion.li
      layout
      initial={{ opacity: 0, x: -12 }}
      animate={{ opacity: 1, x: 0 }}
      className="rounded-2xl border-[1.5px] border-ink bg-cream p-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-semibold">
          {t.live.orgType[c.orgMasked.type]} · {formatDistance(c.orgMasked.distanceM)}
          <span className="font-normal text-ink-2"> · {c.orgMasked.areaLabel}</span>
        </p>
        <span
          className={cn(
            "rounded-full border-[1.5px] border-ink px-2 py-0.5 text-[0.7rem] font-semibold",
            c.reply ? REPLY_STYLE[c.reply] : "bg-sky-soft",
          )}
        >
          {!c.pingedAt
            ? "Shortlisted"
            : c.repliedAt && !c.reply
              ? "Partial · confirming quantity"
              : c.reply
                ? t.live.reply[c.reply]
                : t.live.reply.waiting}
        </span>
      </div>
      <div
        className="mt-2 flex items-center gap-2"
        title="Relative lead strength from inventory and history"
      >
        <div className="h-2.5 flex-1 overflow-hidden rounded-full border-[1.5px] border-ink bg-paper">
          <div className="h-full bg-violet" style={{ width: `${pct}%` }} />
        </div>
        <span className="text-right text-xs font-semibold tabular">
          {pct >= 80 ? "Strong lead" : pct >= 40 ? "Possible lead" : "Weak lead"}
        </span>
      </div>
      <ul className="mt-2 flex flex-wrap gap-1.5">
        {c.reasons.map((r) => (
          <li key={r.label} className="rounded-full bg-paper-2 px-2 py-0.5 text-xs text-ink-2">
            {r.label}
          </li>
        ))}
      </ul>
    </motion.li>
  );
}
