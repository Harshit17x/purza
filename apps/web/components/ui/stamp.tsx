"use client";

import { motion, useReducedMotion } from "motion/react";
import type { ReactNode } from "react";
import { cn } from "@/lib/client/cn";

type Tone = "blue" | "red" | "ink";

const COLOR: Record<Tone, string> = {
  blue: "var(--color-stamp-blue)",
  red: "var(--color-stamp-red)",
  ink: "var(--color-ink)",
};

/**
 * A rubber stamp that thumps onto the page when it scrolls into view (or when it mounts, for
 * stamps that appear after an action). Worn ink via the `.ink-worn` mask; multiplies with paper.
 */
export function Stamp({
  children,
  sub,
  tone = "blue",
  rotate = -8,
  size = "md",
  delay = 0,
  className,
}: {
  children: ReactNode;
  sub?: ReactNode;
  tone?: Tone;
  rotate?: number;
  size?: "sm" | "md" | "lg";
  delay?: number;
  className?: string;
}) {
  const reduce = useReducedMotion();
  const color = COLOR[tone];
  return (
    <motion.div
      aria-hidden
      initial={reduce ? false : { scale: 2.3, opacity: 0, rotate: rotate - 14 }}
      whileInView={{ scale: 1, opacity: 0.92, rotate }}
      viewport={{ once: true, margin: "-8% 0px" }}
      transition={{ type: "spring", stiffness: 520, damping: 24, mass: 0.9, delay }}
      className={cn("pointer-events-none select-none mix-blend-multiply", className)}
      style={{ color }}
    >
      <div
        className={cn(
          "ink-worn flex flex-col items-center rounded-md border-[3px] border-current text-center outline-2 outline-offset-[3px] outline-current",
          size === "sm" && "px-2 py-0.5",
          size === "md" && "px-3.5 py-1",
          size === "lg" && "px-6 py-2",
        )}
      >
        <span
          className={cn(
            "display leading-none tracking-[0.06em] uppercase",
            size === "sm" && "text-base",
            size === "md" && "text-2xl",
            size === "lg" && "text-5xl",
          )}
        >
          {children}
        </span>
        {sub && (
          <span
            className={cn(
              "typed mt-0.5 uppercase",
              size === "lg" ? "text-base" : "text-[0.72rem] font-bold",
            )}
          >
            {sub}
          </span>
        )}
      </div>
    </motion.div>
  );
}

/** Red typed serial in the corner of a challan: "No. 0427". */
export function Serial({ n, className }: { n: string; className?: string }) {
  return <span className={cn("typed text-sm text-stamp-red", className)}>No. {n}</span>;
}
