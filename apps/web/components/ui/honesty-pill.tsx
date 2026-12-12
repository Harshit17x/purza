"use client";

import type { DataBasis } from "@purza/shared";
import { cn } from "@/lib/client/cn";
import { useLocale } from "@/lib/client/locale-provider";

const STYLE: Record<DataBasis, string> = {
  measured: "bg-mint/15 text-mint",
  simulated: "bg-sky/15 text-sky",
  target: "border border-dashed border-sun/60 text-sun",
};

/** Every number on the site says where it comes from. */
export function HonestyPill({ basis, className }: { basis: DataBasis; className?: string }) {
  const { t } = useLocale();
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold tracking-wide",
        STYLE[basis],
        className,
      )}
    >
      {t.honesty[basis]}
    </span>
  );
}
