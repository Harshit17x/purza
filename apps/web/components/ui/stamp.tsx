"use client";

import { motion, useReducedMotion } from "motion/react";
import type { ReactNode } from "react";
import { cn } from "@/lib/client/cn";

type Tone = "pink" | "mint" | "sun" | "orange" | "sky";

const COLOR: Record<Tone, string> = {
  pink: "var(--color-pink)",
  mint: "var(--color-mint)",
  sun: "var(--color-sun)",
  orange: "var(--color-orange)",
  sky: "var(--color-sky)",
};

/**
 * A pixel rubber stamp that thumps onto the page when it scrolls into view (or when it mounts, for
 * stamps that appear after an action): notched pixel frame, glowing ink.
 */
export function Stamp({
  children,
  sub,
  tone = "mint",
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
      initial={reduce ? false : { scale: 2.6, opacity: 0, rotate: rotate - 16 }}
      whileInView={{ scale: 1, opacity: 1, rotate }}
      viewport={{ once: true, margin: "-8% 0px" }}
      transition={{ type: "spring", stiffness: 600, damping: 22, mass: 0.8, delay }}
      className={cn("pointer-events-none select-none", className)}
      style={{ color, filter: `drop-shadow(0 0 10px ${color})` }}
    >
      <div
        className={cn(
          "px px-flat flex flex-col items-center bg-night/75 text-center [--pxc:currentColor]",
          size === "sm" && "px-2 py-0.5 [--px:3px]",
          size === "md" && "px-3.5 py-1.5",
          size === "lg" && "px-6 py-2.5 [--px:6px]",
        )}
      >
        <span
          className={cn(
            "pixel leading-none font-bold tracking-[0.08em] uppercase",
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
              "code mt-1 uppercase opacity-90",
              size === "lg" ? "text-base" : "text-xs",
            )}
          >
            {sub}
          </span>
        )}
      </div>
    </motion.div>
  );
}
