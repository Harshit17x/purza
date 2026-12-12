"use client";

import type { FulfilmentMode, Offer } from "@purza/shared";
import { Camera, CheckCircle2, Lock, MapPin, Unlock } from "lucide-react";
import { motion } from "motion/react";
import { cn } from "@/lib/client/cn";
import { formatDistance, formatPaise } from "@/lib/client/format";
import { useLocale } from "@/lib/client/locale-provider";
import {
  ConditionBadge,
  PartCode,
  StatusChip,
  TierBadge,
  TrustMeter,
} from "@/components/ui/badges";
import { Button } from "@/components/ui/button";

export function OfferCard({
  offer,
  isBest = false,
  accepting = false,
  onAccept,
  className,
}: {
  offer: Offer;
  isBest?: boolean;
  accepting?: boolean;
  onAccept?: (offerId: string, mode: FulfilmentMode) => void;
  className?: string;
}) {
  const { t } = useLocale();
  const revealed = offer.status === "accepted" && Boolean(offer.orgRevealed);
  const released = offer.status === "released";

  return (
    <motion.article
      layout
      transition={{ type: "spring", stiffness: 260, damping: 26 }}
      className={cn(
        "purza-card p-5",
        revealed && "border-teal-400/60",
        released && "opacity-55",
        className,
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <TierBadge tier={offer.partTier} />
            <ConditionBadge condition={offer.condition} />
            {offer.status !== "open" && <StatusChip status={offer.status} />}
            {offer.proofPhotoUrl && (
              <span className="inline-flex items-center gap-1 rounded-full border border-sky-400/40 bg-sky-400/10 px-2 py-0.5 text-[11px] text-sky-400">
                <Camera className="h-3 w-3" strokeWidth={1.5} />
                <span>Shelf photo</span>
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <PartCode code={offer.partLabel} />
            <span className="text-sm font-medium text-fg">
              {revealed && offer.orgRevealed
                ? offer.orgRevealed.name
                : `${offer.orgMasked.type.replace("_", " ")} · ${offer.orgMasked.areaLabel}`}
            </span>
          </div>
        </div>

        <div className="text-right">
          <div className="type-mono text-2xl text-fg-teal">{offer.etaMin} min</div>
          <div className="text-xs text-fg-muted">ETA to gate</div>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3 rounded-[var(--radius-input)] border border-border-subtle bg-deep/65 p-3 sm:grid-cols-3">
        <div>
          <div className="text-xs text-fg-muted">Distance</div>
          <div className="type-mono mt-0.5 text-sm text-fg">
            {formatDistance(offer.orgMasked.distanceM)}
          </div>
        </div>
        <div>
          <div className="text-xs text-fg-muted">Unit Price</div>
          <div className="type-mono mt-0.5 text-sm text-fg">
            {offer.pricePaise !== undefined
              ? `${formatPaise(offer.pricePaise)} × ${offer.qty}`
              : "Awaiting quote"}
          </div>
        </div>
        <div className="col-span-2 sm:col-span-1">
          <div className="text-xs text-fg-muted">Trust</div>
          <TrustMeter trust={offer.trust} className="mt-0.5" />
        </div>
      </div>

      {revealed && offer.orgRevealed ? (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-input)] border border-teal-400/40 bg-teal-400/10 px-3 py-2 text-xs">
          <div className="flex items-center gap-2 text-fg">
            <Unlock className="h-3.5 w-3.5 shrink-0 text-fg-teal" strokeWidth={1.5} />
            <span>{offer.orgRevealed.addressLabel}</span>
            {offer.orgRevealed.gstin && (
              <span className="type-mono text-fg-muted">GSTIN {offer.orgRevealed.gstin}</span>
            )}
          </div>
          <span className="type-mono uppercase text-fg-teal">
            via {offer.orgRevealed.contactVia}
          </span>
        </div>
      ) : (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 text-xs text-fg-muted">
            <Lock className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} />
            <span>{t.controls.masked}</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1 type-mono text-xs text-fg-muted">
              <MapPin className="h-3.5 w-3.5 text-sky-400" strokeWidth={1.5} />
              Score {offer.score.toFixed(2)}
            </span>
            {offer.status === "open" && onAccept && (
              <Button
                variant={isBest ? "teal" : "secondary"}
                size="sm"
                loading={accepting}
                onClick={() => onAccept(offer.id, "rider")}
                leftIcon={<CheckCircle2 className="h-3.5 w-3.5" strokeWidth={1.5} />}
              >
                Accept
              </Button>
            )}
          </div>
        </div>
      )}
    </motion.article>
  );
}
