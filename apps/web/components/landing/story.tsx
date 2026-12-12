"use client";

import { useRef, useState, type ComponentType } from "react";
import { SectionHead } from "@/components/motion/section-head";
import { PixelNum } from "@/components/pixel/pixel-num";
import { cn } from "@/lib/client/cn";
import { gsap, useGSAP } from "@/lib/client/gsap";
import { useLocale } from "@/lib/client/locale-provider";
import {
  AskScene,
  DeliverScene,
  FindScene,
  MessageScene,
  NormaliseScene,
  RankScene,
  UnderstandScene,
} from "./story-scenes";

const STEPS: {
  n: 1 | 2 | 3 | 4 | 5 | 6 | 7;
  accent: string;
  text: string;
  Scene: ComponentType;
}[] = [
  { n: 1, accent: "var(--color-mint)", text: "text-mint", Scene: MessageScene },
  { n: 2, accent: "var(--color-pink)", text: "text-pink", Scene: UnderstandScene },
  { n: 3, accent: "var(--color-orange)", text: "text-orange", Scene: NormaliseScene },
  { n: 4, accent: "var(--color-sky)", text: "text-sky", Scene: FindScene },
  { n: 5, accent: "var(--color-sun)", text: "text-sun", Scene: AskScene },
  { n: 6, accent: "var(--color-mint)", text: "text-mint", Scene: RankScene },
  { n: 7, accent: "var(--color-pink)", text: "text-pink", Scene: DeliverScene },
];

/** Wide screens with motion: pinned, scrubbed horizontal track. Otherwise: a vertical stack. */
const WIDE = "(min-width: 1024px) and (prefers-reduced-motion: no-preference)";

export function Story() {
  const { t } = useLocale();
  const section = useRef<HTMLElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const [step, setStep] = useState(0);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(WIDE, () => {
        const el = track.current!;
        const dist = () => el.scrollWidth - window.innerWidth + 96;
        const tween = gsap.to(el, {
          x: () => -dist(),
          ease: "none",
          scrollTrigger: {
            trigger: section.current,
            start: "top top",
            end: () => `+=${dist()}`,
            pin: true,
            scrub: 0.8,
            invalidateOnRefresh: true,
            onUpdate: (self) => setStep(Math.round(self.progress * 6)),
          },
        });
        // Panels tilt in as they travel, like cards on a conveyor.
        gsap.utils.toArray<HTMLElement>("[data-panel]").forEach((p) => {
          gsap.fromTo(
            p,
            { rotate: 3, scale: 0.92 },
            {
              rotate: 0,
              scale: 1,
              ease: "none",
              scrollTrigger: {
                trigger: p,
                containerAnimation: tween,
                start: "left right",
                end: "center center",
                scrub: true,
              },
            },
          );
        });
      });
    },
    { scope: section },
  );

  return (
    <section
      id="how"
      ref={section}
      className="relative scroll-mt-24 overflow-hidden bg-night py-24 lg:motion-safe:flex lg:motion-safe:h-screen lg:motion-safe:flex-col lg:motion-safe:justify-center lg:motion-safe:py-10"
    >
      <div aria-hidden className="stars absolute inset-0 opacity-60" />
      <div className="relative mx-auto mb-10 flex w-full max-w-7xl flex-wrap items-end justify-between gap-6 px-6 lg:motion-safe:mb-8">
        <SectionHead
          kicker={t.how.kicker}
          title={t.how.title}
          color="text-pink"
          className="max-w-2xl [&_h2]:lg:text-[clamp(2.2rem,4vw,3.6rem)]"
        />
        <div className="hidden lg:motion-safe:block">
          <p className="pixel mb-2 text-sm text-muted">
            {t.story.step} <span className="text-cream">0{step + 1}</span> / 07 · {t.story.progress}
          </p>
          <div className="flex gap-1.5">
            {STEPS.map((s, i) => (
              <span
                key={s.n}
                className="h-3 w-10 transition-colors duration-200 [transition-timing-function:steps(2)]"
                style={{ background: i <= step ? s.accent : "var(--color-night-4)" }}
              />
            ))}
          </div>
        </div>
      </div>

      <div
        ref={track}
        className="relative flex flex-col gap-10 px-6 lg:motion-safe:w-max lg:motion-safe:flex-row lg:motion-safe:gap-12 lg:motion-safe:pr-24 lg:motion-safe:pl-[max(1.5rem,calc((100vw-80rem)/2+1.5rem))]"
      >
        {STEPS.map((s) => (
          <article
            key={s.n}
            data-panel
            className="px mx-auto grid w-full max-w-3xl bg-night-2 [--pxc:var(--color-night-4)] lg:motion-safe:mx-0 lg:motion-safe:h-[min(60vh,480px)] lg:motion-safe:w-[min(76vw,920px)] lg:motion-safe:max-w-none lg:motion-safe:grid-cols-[0.85fr_1.15fr]"
            style={{ ["--pxs" as string]: s.accent }}
          >
            <div className="flex flex-col justify-between gap-6 p-6 sm:p-8">
              <span
                className={cn("text-7xl", s.text)}
                style={{ filter: `drop-shadow(0 0 14px ${s.accent})` }}
              >
                <PixelNum text={`0${s.n}`} />
              </span>
              <div>
                <h3 className="display text-4xl text-cream sm:text-5xl">
                  {t.how[`s${s.n}t` as const]}
                </h3>
                <p className="mt-3 text-lg text-muted">{t.how[`s${s.n}b` as const]}</p>
              </div>
            </div>
            <div className="min-h-64 p-3 pt-0 lg:motion-safe:p-3">
              <s.Scene />
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
