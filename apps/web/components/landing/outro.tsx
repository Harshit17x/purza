"use client";

import { motion, useScroll, useTransform } from "motion/react";
import { useRef } from "react";
import { ButtonLink } from "@/components/ui/button";
import { useLocale } from "@/lib/client/locale-provider";

/**
 * The closing act: a brown stage where the 3D bearing (drawn by BearingStage) rolls in from the
 * right, stops over the wordmark and lies down while the wordmark rises behind it.
 */
export function Outro() {
  const { t } = useLocale();
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end end"] });
  const wordY = useTransform(scrollYProgress, [0.3, 1], ["60%", "8%"]);
  const textOpacity = useTransform(scrollYProgress, [0.35, 0.55], [0, 1]);
  const textY = useTransform(scrollYProgress, [0.35, 0.55], [30, 0]);

  return (
    <section id="outro" ref={ref} className="relative h-[200vh] bg-brown text-cream">
      <div className="sticky top-0 flex h-[100dvh] flex-col overflow-hidden">
        <motion.div
          style={{ opacity: textOpacity, y: textY }}
          className="relative z-10 mx-auto w-full max-w-7xl px-6 pt-28 sm:pt-32"
        >
          <p className="font-mono text-xs tracking-[0.25em] text-amber uppercase">
            {t.outro.kicker}
          </p>
          <h2 className="display mt-4 max-w-2xl text-[clamp(2.6rem,5.4vw,5rem)] leading-[0.95]">
            {t.cta.title} <em className="text-amber">{t.cta.accent}</em>
          </h2>
          <div className="mt-6 flex max-w-2xl flex-wrap items-center gap-6">
            <p className="max-w-sm text-cream/75">{t.cta.body}</p>
            <ButtonLink href="/demo" tone="orange" size="lg" arrow>
              {t.cta.button}
            </ButtonLink>
          </div>
        </motion.div>

        <div className="relative mt-auto">
          <div aria-hidden className="mx-6 h-px bg-cream/25" />
          <motion.p
            aria-hidden
            style={{ y: wordY }}
            className="display text-center text-[clamp(7rem,30vw,30rem)] leading-[0.8] text-cream/95 select-none"
          >
            Purza
          </motion.p>
        </div>
      </div>
    </section>
  );
}
