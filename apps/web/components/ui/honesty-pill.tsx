"use client";

import type { DataBasis } from "@purza/shared";
import { cn } from "@/lib/client/cn";
import { useLocale } from "@/lib/client/locale-provider";

const STYLE: Record<DataBasis, string> = {
  measured: "bg-teal text-ink",
  simulated: "bg-violet text-white",
  target: "bg-cream text-orange-deep border-dashed",
};

/** Every number on the site says where it comes from. */
export function HonestyPill({ basis, className }: { basis: DataBasis; className?: string }) {
  const { t } = useLocale();
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border-[1.5px] border-ink px-2 py-0.5 font-mono text-[0.68rem] font-semibold tracking-wider",
        STYLE[basis],
        className,
      )}
    >
      {t.honesty[basis]}
    </span>
  );
}
