import Link from "next/link";
import type { ComponentProps } from "react";
import { cn } from "@/lib/client/cn";

type Tone = "primary" | "secondary";

const TONES: Record<Tone, string> = {
  primary: "bg-orange text-ink hover:brightness-110",
  secondary: "border border-line text-cream hover:bg-night-3",
};

/** Rounded, flat button. Primary is the one orange action on a screen; secondary is outlined. */
export const buttonClass = (tone: Tone = "primary", size: "md" | "lg" = "md") =>
  cn(
    "inline-flex items-center justify-center gap-2 rounded-full font-semibold whitespace-nowrap transition",
    "disabled:pointer-events-none disabled:opacity-50",
    size === "lg" ? "h-12 px-6 text-base" : "h-10 px-4 text-sm",
    TONES[tone],
  );

export function ButtonLink({
  tone,
  size,
  className,
  ...props
}: ComponentProps<typeof Link> & { tone?: Tone; size?: "md" | "lg" }) {
  return <Link className={cn(buttonClass(tone, size), className)} {...props} />;
}

export function Button({
  tone,
  size,
  className,
  type = "button",
  ...props
}: ComponentProps<"button"> & { tone?: Tone; size?: "md" | "lg" }) {
  return <button type={type} className={cn(buttonClass(tone, size), className)} {...props} />;
}
