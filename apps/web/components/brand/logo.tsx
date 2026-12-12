import Link from "next/link";
import { cn } from "@/lib/client/cn";

/** A bearing seen face-on: outer race, inner race. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden className={cn("h-8 w-8 text-orange", className)}>
      <circle cx="16" cy="16" r="12.5" fill="none" stroke="currentColor" strokeWidth="4" />
      <circle cx="16" cy="16" r="4.5" fill="currentColor" />
    </svg>
  );
}

export function Logo({ className }: { className?: string }) {
  return (
    <Link href="/" aria-label="Purza home" className={cn("flex items-center gap-2", className)}>
      <LogoMark />
      <span className="display text-xl text-cream">Purza</span>
    </Link>
  );
}
