"use client";

import { motion, useReducedMotion, useScroll, useTransform, type MotionValue } from "motion/react";
import { useRef, type ReactNode } from "react";
import { BearingArt } from "@/components/brand/bearing-art";
import { ButtonLink } from "@/components/ui/button";
import { HonestyPill } from "@/components/ui/honesty-pill";
import { cn } from "@/lib/client/cn";
import { useLocale } from "@/lib/client/locale-provider";

const EASE = [0.22, 1, 0.36, 1] as const;

/** Fades a panel in and out over a slice of the story's scroll progress. */
function Panel({
  progress,
  range,
  className,
  children,
}: {
  progress: MotionValue<number>;
  /** [in-start, in-end, out-start, out-end], or [visible-until, out-end] for the first panel. */
  range: [number, number, number, number] | [number, number];
  className?: string;
  children: ReactNode;
}) {
  const first = range.length === 2;
  const opacity = useTransform(progress, range, first ? [1, 0] : [0, 1, 1, 0]);
  const y = useTransform(progress, range, first ? [0, -40] : [40, 0, 0, -40]);
  const pointerEvents = useTransform(opacity, (o) => (o > 0.5 ? "auto" : "none"));
  return (
    <motion.div style={{ opacity, y, pointerEvents }} className={cn("absolute inset-0", className)}>
      {children}
    </motion.div>
  );
}

function Reveal({ children, delay }: { children: ReactNode; delay: number }) {
  const reduce = useReducedMotion();
  return (
    <span className="block overflow-hidden pb-[0.06em]">
      <motion.span
        className="block"
        initial={reduce ? false : { y: "110%" }}
        animate={{ y: 0 }}
        transition={{ duration: 1, delay, ease: EASE }}
      >
        {children}
      </motion.span>
    </span>
  );
}

/**
 * The opening story. A tall section with a pinned stage; the 3D bearing (drawn by BearingStage)
 * moves through three poses while these panels take turns: the promise, how Purza reads a part
 * number, and the exploded view of what can substitute.
 */
export function Story() {
  const { t } = useLocale();
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end end"] });
  const numeral = useTransform(scrollYProgress, [0.25, 0.4, 0.52, 0.62], [0, 1, 1, 0]);
  const numeralX = useTransform(scrollYProgress, [0.25, 0.62], ["8%", "-8%"]);
  const hint = useTransform(scrollYProgress, [0, 0.06], [1, 0]);

  return (
    <section id="story" ref={ref} className="relative h-[360vh]">
      <div className="sticky top-0 h-[100dvh] overflow-hidden">
        {/* giant part number behind the face-on bearing */}
        <motion.p
          aria-hidden
          style={{ opacity: numeral, x: numeralX }}
          className="display pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 text-center text-[34vw] leading-none text-paper-2 select-none"
        >
          6205
        </motion.p>

        {/* fallback art when WebGL is unavailable */}
        <div className="pointer-events-none absolute top-1/2 right-[6%] hidden w-[38vw] max-w-[520px] -translate-y-1/2 [html[data-webgl=off]_&]:block">
          <BearingArt />
        </div>

        <div className="relative z-10 mx-auto h-full max-w-7xl px-6">
          {/* 1 · the promise */}
          <Panel
            progress={scrollYProgress}
            range={[0.16, 0.24]}
            className="flex items-end pb-[9vh] md:items-center md:pt-20 md:pb-0"
          >
            <div className="max-w-xl md:max-w-[44%]">
              <p className="mb-6 inline-flex items-center gap-2 font-mono text-xs tracking-[0.2em] text-orange-deep uppercase">
                <span className="relative flex h-2 w-2">
                  <span className="absolute inset-0 animate-ping rounded-full bg-rose" />
                  <span className="relative h-2 w-2 rounded-full bg-rose" />
                </span>
                {t.hero.kicker}
              </p>
              <h1 className="display text-[clamp(3rem,7.4vw,7rem)] leading-[0.92]">
                <Reveal delay={0.1}>{t.hero.line1}</Reveal>
                <Reveal delay={0.2}>{t.hero.line2}</Reveal>
                <Reveal delay={0.3}>
                  {t.hero.line3} <em className="text-orange">{t.hero.accent}</em>
                </Reveal>
              </h1>
              <motion.p
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.7, duration: 0.8 }}
                className="mt-6 max-w-md text-lg text-ink-2"
              >
                {t.hero.sub}
              </motion.p>
              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.85, duration: 0.8, ease: EASE }}
                className="mt-8 flex flex-wrap items-center gap-3"
              >
                <ButtonLink href="/demo" tone="orange" size="lg" arrow>
                  {t.hero.ctaPrimary}
                </ButtonLink>
                <ButtonLink href="/#how" tone="paper" size="lg">
                  {t.hero.ctaSecondary}
                </ButtonLink>
              </motion.div>
              <div className="mt-7 flex flex-wrap items-center gap-3 text-sm text-ink-2">
                <span>{t.impact.ttfc}</span>
                <span className="display text-2xl text-ink tabular">≤ 10 min</span>
                <HonestyPill basis="target" />
              </div>
            </div>
          </Panel>

          {/* 2 · reading the part number */}
          <Panel
            progress={scrollYProgress}
            range={[0.3, 0.37, 0.52, 0.58]}
            className="flex items-end justify-end pb-[8vh] md:items-center md:pb-0"
          >
            <div className="max-w-md rounded-3xl bg-paper/85 p-5 backdrop-blur-sm md:bg-transparent md:p-0 md:backdrop-blur-none">
              <p className="font-mono text-xs tracking-[0.2em] text-orange-deep uppercase">
                {t.story.readKicker}
              </p>
              <h2 className="display mt-3 text-[clamp(2.4rem,4.6vw,4.4rem)]">
                {t.story.readTitle}
              </h2>
              <p className="mt-4 text-ink-2 md:text-lg">{t.story.readBody}</p>
              <dl className="mt-6 grid grid-cols-4 border-y border-ink/30 font-mono text-sm">
                {[
                  ["d", "25"],
                  ["D", "52"],
                  ["B", "15"],
                  ["", "2RS"],
                ].map(([k, v], i) => (
                  <div key={i} className={cn("py-3", i > 0 && "border-l border-ink/20 pl-3")}>
                    <dt className="text-xs text-muted">{k || "seal"}</dt>
                    <dd className="text-lg font-semibold">{v}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </Panel>

          {/* 3 · exploded: what else fits */}
          <Panel
            progress={scrollYProgress}
            range={[0.62, 0.68, 0.86, 0.92]}
            className="flex items-end pb-[8vh] md:items-center md:pb-0"
          >
            <div className="max-w-md rounded-3xl bg-paper/85 p-5 backdrop-blur-sm md:bg-transparent md:p-0 md:backdrop-blur-none">
              <p className="font-mono text-xs tracking-[0.2em] text-orange-deep uppercase">
                {t.story.partsKicker}
              </p>
              <h2 className="display mt-3 text-[clamp(2.4rem,4.6vw,4.4rem)]">
                {t.story.partsTitle}
              </h2>
              <p className="mt-4 text-ink-2 md:text-lg">{t.story.partsBody}</p>
              <ul className="mt-6 space-y-2 font-mono text-sm">
                {[
                  ["SKF 6205-2RS", t.live.tier.exact, "bg-lime"],
                  ["NBC 6205-2RS", t.live.tier.interchangeable, "bg-sky-soft"],
                  ["6205-ZZ", t.live.tier.substitute, "bg-orange-soft"],
                ].map(([part, tier, bg]) => (
                  <li
                    key={part}
                    className="flex items-center justify-between gap-3 border-b border-ink/20 pb-2"
                  >
                    <span className="font-semibold">{part}</span>
                    <span
                      className={cn(
                        "rounded-full border border-ink px-2 py-0.5 font-sans text-xs",
                        bg,
                      )}
                    >
                      {tier}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </Panel>
        </div>

        <motion.p
          style={{ opacity: hint }}
          className="pointer-events-none absolute bottom-6 left-1/2 hidden -translate-x-1/2 flex-col items-center gap-2 font-mono text-[0.7rem] tracking-[0.3em] text-ink-2 uppercase md:flex"
        >
          {t.story.scroll}
          <span className="h-10 w-px animate-pulse bg-ink/50" />
        </motion.p>
      </div>
    </section>
  );
}
