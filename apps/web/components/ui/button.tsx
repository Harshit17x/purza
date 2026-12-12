import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/client/cn";

type Tone = "orange" | "pink" | "mint" | "sun" | "night";

const TONES: Record<Tone, string> = {
  orange: "bg-orange text-night [--pxs:var(--color-pink)] hover:bg-[#ff8f3d]",
  pink: "bg-pink text-night [--pxs:var(--color-sun)] hover:bg-[#ff4fa6]",
  mint: "bg-mint text-night [--pxs:var(--color-pink)] hover:bg-[#6bffc9]",
  sun: "bg-sun text-night [--pxs:var(--color-pink)] hover:bg-[#ffe14d]",
  night: "bg-night-3 text-cream [--pxs:var(--color-orange)] hover:bg-night-4",
};

/** Chunky 8-bit button: notched pixel border, stepped coloured shadow, presses flat on click. */
export const buttonClass = (tone: Tone = "orange", size: "md" | "lg" = "md") =>
  cn(
    "group/btn px px-btn pixel inline-flex items-center justify-center gap-2.5 font-semibold whitespace-nowrap select-none",
    "disabled:pointer-events-none disabled:opacity-50",
    size === "lg" ? "px-6 py-3 text-xl" : "px-4 py-2 text-base",
    TONES[tone],
  );

export function ButtonLink({
  tone,
  size,
  className,
  children,
  arrow = false,
  ...props
}: ComponentProps<typeof Link> & {
  tone?: Tone;
  size?: "md" | "lg";
  arrow?: boolean;
  children: ReactNode;
}) {
  return (
    <Link className={cn(buttonClass(tone, size), className)} {...props}>
      {children}
      {arrow && <Arrow />}
    </Link>
  );
}

export function Button({
  tone,
  size,
  className,
  ...props
}: ComponentProps<"button"> & { tone?: Tone; size?: "md" | "lg" }) {
  return <button type="button" className={cn(buttonClass(tone, size), className)} {...props} />;
}

/** Pixel arrow, 7×7, in the current text colour. */
export function Arrow({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 7 7"
      className={cn(
        "sprite h-4 w-4 transition-transform duration-150 [transition-timing-function:steps(2)] group-hover/btn:translate-x-1",
        className,
      )}
      aria-hidden
    >
      <path
        d="M0 3h5v1H0zM3 1h1v1H3zM4 2h1v1H4zM5 3h1v1H5zM4 4h1v1H4zM3 5h1v1H3z"
        fill="currentColor"
      />
    </svg>
  );
}
