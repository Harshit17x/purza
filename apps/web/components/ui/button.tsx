import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/client/cn";

type Tone = "orange" | "ink" | "lime" | "paper" | "violet";

const TONES: Record<Tone, string> = {
  orange: "bg-orange text-ink",
  ink: "bg-ink text-paper",
  lime: "bg-lime text-ink",
  paper: "bg-cream text-ink",
  violet: "bg-violet text-white",
};

/** Chunky pop button: lifts on hover, presses flat on click. */
export const buttonClass = (tone: Tone = "orange", size: "md" | "lg" = "md") =>
  cn(
    "group/btn pop inline-flex items-center justify-center gap-2 rounded-full font-semibold whitespace-nowrap",
    "transition-[transform,box-shadow] duration-150 ease-out",
    "hover:-translate-x-0.5 hover:-translate-y-0.5 hover:shadow-[6px_6px_0_0_var(--color-ink)]",
    "active:translate-x-[3px] active:translate-y-[3px] active:shadow-none",
    "disabled:pointer-events-none disabled:opacity-50",
    size === "lg" ? "px-7 py-3.5 text-lg" : "px-5 py-2.5 text-[0.95rem]",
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

export function Arrow({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={cn(
        "h-5 w-5 transition-transform duration-200 group-hover/btn:translate-x-1",
        className,
      )}
      aria-hidden
    >
      <path
        d="M4 12h15m-6-6 6 6-6 6"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
