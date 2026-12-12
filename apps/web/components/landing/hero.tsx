"use client";

import { motion, useReducedMotion, useScroll, useTransform } from "motion/react";
import { useRef } from "react";
import { BearingArt } from "@/components/brand/bearing-art";
import { Stamp } from "@/components/ui/stamp";
import { ButtonLink } from "@/components/ui/button";
import { HonestyPill } from "@/components/ui/honesty-pill";
import { useLocale } from "@/lib/client/locale-provider";

const EASE = [0.22, 1, 0.36, 1] as const;

function Words({ text, delay, className }: { text: string; delay: number; className?: string }) {
  const reduce = useReducedMotion();
  return (
    <span className={className}>
      {text.split(" ").map((w, i) => (
        <span key={`${w}-${i}`} className="inline-block overflow-hidden pb-[0.08em] align-bottom">
          <motion.span
            className="inline-block"
            initial={reduce ? false : { y: "105%", rotate: 4 }}
            animate={{ y: 0, rotate: 0 }}
            transition={{ duration: 0.8, delay: delay + i * 0.07, ease: EASE }}
          >
            {w}
            {" "}
          </motion.span>
        </span>
      ))}
    </span>
  );
}

/** A floating example chip around the bearing (illustration, not data). */
function Sticker({
  children,
  className,
  delay,
  tilt,
}: {
  children: React.ReactNode;
  className: string;
  delay: number;
  tilt: number;
}) {
  return (
    <motion.div
      initial={{ scale: 0, rotate: tilt * 3 }}
      animate={{ scale: 1, rotate: tilt }}
      transition={{ type: "spring", stiffness: 260, damping: 16, delay }}
      className={`absolute ${className}`}
    >
      <div
        className="pop animate-float rounded-2xl px-3.5 py-2 font-mono text-sm font-semibold whitespace-nowrap"
        style={{ ["--tilt" as string]: `${tilt}deg` }}
      >
        {children}
      </div>
    </motion.div>
  );
}

export function Hero() {
  const { t } = useLocale();
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end start"] });
  const artY = useTransform(scrollYProgress, [0, 1], [0, 140]);
  const artRotate = useTransform(scrollYProgress, [0, 1], [0, 90]);

  return (
    <section ref={ref} className="dot-grid relative overflow-hidden pt-28 pb-16 sm:pt-32 lg:pb-24">
      {/* colour blobs */}
      <div
        aria-hidden
        className="pointer-events-none absolute -top-24 -right-24 h-80 w-80 rounded-full bg-pink/50 blur-3xl"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute bottom-0 -left-32 h-96 w-96 rounded-full bg-violet/25 blur-3xl"
      />

      <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-6 lg:grid-cols-[1.15fr_1fr]">
        <div>
          <motion.p
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, ease: EASE }}
            className="mb-6 inline-flex items-center gap-2 rounded-full border-2 border-ink bg-cream px-3 py-1 font-mono text-xs font-semibold tracking-wide uppercase"
          >
            <span className="relative flex h-2.5 w-2.5">
              <span className="absolute inset-0 animate-ping rounded-full bg-rose" />
              <span className="relative h-2.5 w-2.5 rounded-full bg-rose" />
            </span>
            {t.hero.kicker}
          </motion.p>

          <h1 className="display text-[clamp(3.1rem,8.4vw,7.4rem)]">
            <Words text={t.hero.line1} delay={0.05} className="block" />
            <Words text={t.hero.line2} delay={0.25} className="block" />
            <span className="block">
              <Words text={t.hero.line3} delay={0.45} />
              <span className="relative inline-block">
                <motion.span
                  aria-hidden
                  initial={{ scaleX: 0 }}
                  animate={{ scaleX: 1 }}
                  transition={{ delay: 0.85, duration: 0.6, ease: EASE }}
                  className="absolute inset-x-[-0.1em] top-[0.18em] bottom-[0.02em] -z-10 origin-left -rotate-1 rounded-lg bg-lime"
                />
                <Words
                  text={t.hero.accent}
                  delay={0.7}
                  className="font-serif font-normal tracking-normal italic"
                />
                <svg
                  aria-hidden
                  viewBox="0 0 300 24"
                  className="absolute -bottom-3 left-0 h-5 w-full overflow-visible"
                  preserveAspectRatio="none"
                >
                  <motion.path
                    d="M3 15 C 60 4, 110 22, 160 12 S 260 6, 297 14"
                    fill="none"
                    stroke="var(--color-violet)"
                    strokeWidth="6"
                    strokeLinecap="round"
                    initial={{ pathLength: 0 }}
                    animate={{ pathLength: 1 }}
                    transition={{ delay: 1.1, duration: 0.9, ease: EASE }}
                  />
                </svg>
              </span>
            </span>
          </h1>

          <motion.p
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.9, duration: 0.7, ease: EASE }}
            className="mt-8 max-w-xl text-lg text-ink-2 sm:text-xl"
          >
            {t.hero.sub}
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 1.05, duration: 0.7, ease: EASE }}
            className="mt-9 flex flex-wrap items-center gap-4"
          >
            <ButtonLink href="/demo" tone="orange" size="lg" arrow>
              {t.hero.ctaPrimary}
            </ButtonLink>
            <ButtonLink href="/#how" tone="paper" size="lg">
              {t.hero.ctaSecondary}
            </ButtonLink>
          </motion.div>

          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 1.4 }}
            className="mt-9 inline-flex flex-wrap items-center gap-3 rounded-2xl border-2 border-dashed border-ink/40 px-4 py-2.5"
          >
            <span className="text-sm font-medium text-ink-2">{t.impact.ttfc}</span>
            <span className="display text-2xl tabular">≤ 10 min</span>
            <HonestyPill basis="target" />
          </motion.div>
        </div>

        <motion.div
          style={{ y: artY }}
          className="relative mx-auto aspect-square w-full max-w-[520px]"
        >
          {[0, 0.8, 1.6].map((d) => (
            <span
              key={d}
              aria-hidden
              className="absolute inset-0 animate-ping-ring rounded-full border-[3px] border-orange/60"
              style={{ animationDelay: `${d}s` }}
            />
          ))}
          <motion.div
            initial={{ scale: 0.6, rotate: -40, opacity: 0 }}
            animate={{ scale: 1, rotate: 0, opacity: 1 }}
            transition={{ type: "spring", stiffness: 120, damping: 14, delay: 0.2 }}
            className="absolute inset-[6%]"
          >
            <motion.div style={{ rotate: artRotate }} className="h-full w-full">
              <BearingArt className="h-full w-full drop-shadow-[10px_10px_0_var(--color-carbon-pink)]" />
            </motion.div>
          </motion.div>
          <Stamp
            sub="ring 1 · 800 m"
            rotate={-11}
            delay={1.7}
            className="absolute bottom-[7%] left-[22%] z-10"
          >
            Matched
          </Stamp>
          <Sticker className="top-[4%] -left-[4%] [&>div]:bg-lime" delay={0.9} tilt={-6}>
            6205-2RS
          </Sticker>
          <Sticker className="top-[14%] -right-[6%] [&>div]:bg-sky" delay={1.05} tilt={5}>
            800 m · Ring 1
          </Sticker>
          <Sticker className="bottom-[16%] -left-[8%] [&>div]:bg-pink" delay={1.2} tilt={4}>
            ₹420 / pc
          </Sticker>
          <Sticker className="right-[0%] bottom-[2%] [&>div]:bg-cream" delay={1.35} tilt={-4}>
            ✓ Have it
          </Sticker>
        </motion.div>
      </div>
    </section>
  );
}
