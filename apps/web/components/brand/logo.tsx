import Link from "next/link";
import { cn } from "@/lib/client/cn";
import { r2 } from "@/lib/client/round";

/** Bearing mark: spins on hover. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 40 40"
      className={cn(
        "transition-transform duration-700 ease-[var(--ease-spring)] group-hover:rotate-[200deg]",
        className,
      )}
      aria-hidden
    >
      <circle
        cx="20"
        cy="20"
        r="18"
        fill="var(--color-orange)"
        stroke="var(--color-ink)"
        strokeWidth="2.5"
      />
      <circle
        cx="20"
        cy="20"
        r="11"
        fill="var(--color-paper)"
        stroke="var(--color-ink)"
        strokeWidth="2.5"
      />
      {Array.from({ length: 6 }, (_, i) => {
        const a = (i / 6) * Math.PI * 2;
        return (
          <circle
            key={i}
            cx={r2(20 + Math.cos(a) * 14.5)}
            cy={r2(20 + Math.sin(a) * 14.5)}
            r="2.4"
            fill="var(--color-ink)"
          />
        );
      })}
      <circle cx="20" cy="20" r="4.5" fill="var(--color-ink)" />
    </svg>
  );
}

export function Logo({ className, tone = "ink" }: { className?: string; tone?: "ink" | "paper" }) {
  return (
    <Link
      href="/"
      className={cn("group inline-flex items-center gap-2.5", className)}
      aria-label="Purza home"
    >
      <LogoMark className="h-9 w-9 shrink-0" />
      <span className="flex flex-col leading-none">
        <span
          className={cn("display text-[1.65rem]", tone === "paper" ? "text-paper" : "text-ink")}
        >
          Purza
        </span>
        <span
          lang="hi"
          className={cn(
            "text-[0.7rem] font-semibold tracking-wide",
            tone === "paper" ? "text-paper/60" : "text-ink/55",
          )}
        >
          पुर्ज़ा
        </span>
      </span>
    </Link>
  );
}
