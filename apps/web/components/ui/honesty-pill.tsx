"use client";

import type { DataBasis } from "@purza/shared";
import { cn } from "@/lib/client/cn";
import { useLocale } from "@/lib/client/locale-provider";

const STYLE: Record<DataBasis, string> = {
  measured: "bg-mint text-night",
  simulated: "bg-sky text-night",
  target: "bg-transparent text-sun outline-2 outline-dashed outline-sun -outline-offset-2",
};

/** Every number on the site says where it comes from. */
export function HonestyPill({ basis, className }: { basis: DataBasis; className?: string }) {
  const { t } = useLocale();
  return (
    <span
      className={cn(
        "pixel inline-flex items-center px-2 py-0.5 text-xs font-semibold tracking-wider",
        STYLE[basis],
        className,
      )}
    >
      {t.honesty[basis]}
    </span>
  );
}
