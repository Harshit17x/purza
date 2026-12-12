"use client";

import { motion, useInView, useScroll, useSpring } from "motion/react";
import { useEffect, useRef, useState, type ComponentType } from "react";
import { cn } from "@/lib/client/cn";
import { useLocale } from "@/lib/client/locale-provider";
import { Serial, Stamp } from "@/components/ui/stamp";
import {
  AskVignette,
  DeliverVignette,
  FindVignette,
  MessageVignette,
  NormaliseVignette,
  RankVignette,
  UnderstandVignette,
} from "./vignettes";

const STAMPS: Partial<Record<number, [string, string]>> = {
  2: ["Parsed", "6205-2RS × 2"],
  6: ["Best offer", "score 84"],
  7: ["Received", "OTP ✓"],
};

const STEPS: { n: 1 | 2 | 3 | 4 | 5 | 6 | 7; bg: string; Art: ComponentType }[] = [
  { n: 1, bg: "bg-violet-soft", Art: MessageVignette },
  { n: 2, bg: "bg-lime-soft", Art: UnderstandVignette },
  { n: 3, bg: "bg-pink-soft", Art: NormaliseVignette },
  { n: 4, bg: "bg-sky-soft", Art: FindVignette },
  { n: 5, bg: "bg-orange-soft", Art: AskVignette },
  { n: 6, bg: "bg-lime-soft", Art: RankVignette },
  { n: 7, bg: "bg-violet-soft", Art: DeliverVignette },
];

function Step({ index, onActive }: { index: number; onActive: (i: number) => void }) {
  const { t } = useLocale();
  const ref = useRef<HTMLLIElement>(null);
  const active = useInView(ref, { margin: "-45% 0px -45% 0px" });
  useEffect(() => {
    if (active) onActive(index);
  }, [active, index, onActive]);
  const s = STEPS[index]!;
  const title = t.how[`s${s.n}t` as const];
  const body = t.how[`s${s.n}b` as const];
  return (
    <motion.li
      ref={ref}
      initial={{ opacity: 0, y: 60, rotate: index % 2 ? 1.5 : -1.5 }}
      whileInView={{ opacity: 1, y: 0, rotate: 0 }}
      viewport={{ once: true, margin: "-10%" }}
      transition={{ type: "spring", stiffness: 120, damping: 18 }}
      className={cn(
        "pop-lg perf grid gap-6 rounded-[1.25rem] p-6 pt-11 [--perf-bg:var(--color-paper-2)] sm:grid-cols-[1fr_1.1fr] sm:p-8 sm:pt-12",
        s.bg,
      )}
    >
      <div className="flex flex-col justify-between gap-6">
        <div className="flex items-start justify-between">
          <span className="display text-7xl text-ink/15 tabular">0{s.n}</span>
          <Serial n={`04${String(s.n).padStart(2, "0")}`} className="mt-2" />
        </div>
        <div>
          <h3 className="display text-4xl">{title}</h3>
          <p className="mt-3 text-lg text-ink-2">{body}</p>
        </div>
      </div>
      <div className="relative h-56 rounded-2xl border-2 border-ink bg-cream/70 p-4">
        <s.Art />
        {STAMPS[s.n] && (
          <Stamp
            sub={STAMPS[s.n]![1]}
            tone={s.n === 7 ? "red" : "blue"}
            rotate={index % 2 ? 7 : -9}
            className="absolute -right-3 -bottom-5"
            delay={0.35}
          >
            {STAMPS[s.n]![0]}
          </Stamp>
        )}
      </div>
    </motion.li>
  );
}

export function HowItWorks() {
  const { t } = useLocale();
  const ref = useRef<HTMLElement>(null);
  const [active, setActive] = useState(0);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start center", "end center"] });
  const fill = useSpring(scrollYProgress, { stiffness: 120, damping: 24 });

  return (
    <section id="how" ref={ref} className="relative scroll-mt-24 bg-paper-2 py-24">
      <div className="mx-auto grid max-w-7xl gap-12 px-6 lg:grid-cols-[0.8fr_1.6fr]">
        <div className="lg:sticky lg:top-28 lg:self-start">
          <p className="font-mono text-sm font-semibold tracking-widest text-violet-deep uppercase">
            {t.how.kicker}
          </p>
          <h2 className="display mt-3 text-[clamp(2.4rem,5vw,4.2rem)]">{t.how.title}</h2>
          <ol className="relative mt-10 hidden space-y-1 lg:block" aria-hidden>
            <div className="absolute top-2 bottom-2 left-[15px] w-1 rounded-full bg-ink/10">
              <motion.div
                className="w-full origin-top rounded-full bg-orange"
                style={{ scaleY: fill, height: "100%" }}
              />
            </div>
            {STEPS.map((s, i) => (
              <li key={s.n} className="relative flex items-center gap-4 py-1.5">
                <span
                  className={cn(
                    "grid h-8 w-8 place-items-center rounded-full border-2 border-ink font-mono text-sm font-bold transition-colors duration-300",
                    i <= active ? "bg-orange" : "bg-cream",
                  )}
                >
                  {s.n}
                </span>
                <span
                  className={cn(
                    "text-lg font-semibold transition-all duration-300",
                    i === active ? "translate-x-1 text-ink" : "text-ink/45",
                  )}
                >
                  {t.how[`s${s.n}t` as const]}
                </span>
              </li>
            ))}
          </ol>
        </div>
        <ol className="space-y-8">
          {STEPS.map((s, i) => (
            <Step key={s.n} index={i} onActive={setActive} />
          ))}
        </ol>
      </div>
    </section>
  );
}
