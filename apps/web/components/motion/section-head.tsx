"use client";

import { useRef, type ReactNode } from "react";
import { cn } from "@/lib/client/cn";
import { gsap, MOTION_OK, PIXEL_CHARS, useGSAP } from "@/lib/client/gsap";

/**
 * Kicker (pixel, scrambles in) + big title whose words step up into place on scroll.
 * Words are React-rendered spans, so locale changes never fight the animation.
 */
export function SectionHead({
  kicker,
  title,
  color = "text-orange",
  className,
  children,
}: {
  kicker: string;
  title: string;
  color?: string;
  className?: string;
  children?: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(MOTION_OK, () => {
        const tl = gsap.timeline({
          scrollTrigger: { trigger: ref.current, start: "top 82%", once: true },
        });
        tl.from("[data-w]", { yPercent: 110, duration: 0.45, ease: "steps(5)", stagger: 0.05 }).to(
          "[data-kicker]",
          { duration: 0.6, scrambleText: { text: kicker, chars: PIXEL_CHARS, speed: 0.5 } },
          0,
        );
      });
    },
    { scope: ref, dependencies: [title, kicker], revertOnUpdate: true },
  );
  return (
    <div ref={ref} className={className}>
      <p className={cn("pixel flex items-center gap-2 text-sm tracking-[0.2em] uppercase", color)}>
        <span className="inline-block h-2.5 w-2.5 animate-blink bg-current" />
        <span data-kicker>{kicker}</span>
      </p>
      <h2 className="display mt-4 text-[clamp(2.4rem,5.4vw,4.6rem)] text-cream">
        {title.split(" ").map((w, i) => (
          <span key={`${w}-${i}`} className="inline-block overflow-hidden pb-[0.08em] align-bottom">
            <span data-w className="inline-block">
              {w}&nbsp;
            </span>
          </span>
        ))}
      </h2>
      {children}
    </div>
  );
}
