"use client";

import type { DataBasis } from "@purza/shared";
import { useRef } from "react";
import { SectionHead } from "@/components/motion/section-head";
import { PixelSprite } from "@/components/pixel/pixel-sprite";
import { BEARING, PARCEL, SCOOTER } from "@/components/pixel/sprites";
import { ButtonLink } from "@/components/ui/button";
import { CountUp } from "@/components/ui/count-up";
import { PixelNum } from "@/components/pixel/pixel-num";
import { HonestyPill } from "@/components/ui/honesty-pill";
import { Stamp } from "@/components/ui/stamp";
import { gsap, MOTION_OK, useGSAP } from "@/lib/client/gsap";
import { useLocale } from "@/lib/client/locale-provider";

type Stat = {
  value: number;
  prefix?: string;
  suffix: string;
  label: string;
  note: string;
  basis: DataBasis;
  accent: string;
  text: string;
};

export function Impact() {
  const { t } = useLocale();
  const stats: Stat[] = [
    {
      value: 100,
      suffix: "%",
      label: t.impact.parser,
      note: t.impact.parserNote,
      basis: "measured",
      accent: "var(--color-mint)",
      text: "text-mint",
    },
    {
      value: 100,
      suffix: "%",
      label: t.impact.holdout,
      note: t.impact.holdoutNote,
      basis: "measured",
      accent: "var(--color-sky)",
      text: "text-sky",
    },
    {
      value: 10,
      prefix: "≤",
      suffix: "min",
      label: t.impact.ttfc,
      note: t.impact.ttfcNote,
      basis: "target",
      accent: "var(--color-sun)",
      text: "text-sun",
    },
    {
      value: 70,
      prefix: "≥",
      suffix: "%",
      label: t.impact.match,
      note: t.impact.matchNote,
      basis: "target",
      accent: "var(--color-pink)",
      text: "text-pink",
    },
  ];
  return (
    <section className="relative bg-night-2 py-24">
      <div aria-hidden className="px-grid absolute inset-0" />
      <div className="relative mx-auto max-w-7xl px-6">
        <SectionHead kicker={t.impact.kicker} title={t.impact.title} color="text-mint" />
        <div className="mt-14 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          {stats.map((s) => (
            <div
              key={s.label}
              data-pop
              className="px flex flex-col bg-night p-6 transition-transform duration-150 [transition-timing-function:steps(2)] hover:-translate-y-2"
              style={{ ["--pxs" as string]: s.accent }}
            >
              <HonestyPill basis={s.basis} className="self-start" />
              <p
                className={`mt-6 flex items-end gap-2 text-6xl leading-none ${s.text}`}
                style={{ filter: `drop-shadow(0 0 12px ${s.accent})` }}
              >
                {s.prefix && <span className="display text-5xl">{s.prefix}</span>}
                <CountUp value={s.value} render={(v) => <PixelNum text={v} />} />
                <span className="pixel text-xl">{s.suffix.replace("%", "")}</span>
                {s.suffix === "%" && <PixelNum text="%" className="text-4xl" />}
              </p>
              <p className="mt-4 text-lg font-semibold text-cream">{s.label}</p>
              <p className="pixel mt-1 text-sm text-muted">{s.note}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export function FinalCta() {
  const { t } = useLocale();
  const root = useRef<HTMLElement>(null);
  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(MOTION_OK, () => {
        // The rider crosses the section as you scroll through it.
        gsap.fromTo(
          "[data-cta-rider]",
          { xPercent: -100, left: "0%" },
          {
            left: "100%",
            ease: "none",
            scrollTrigger: {
              trigger: root.current,
              start: "top bottom",
              end: "bottom top",
              scrub: 0.5,
            },
          },
        );
      });
    },
    { scope: root },
  );
  return (
    <section ref={root} className="relative overflow-hidden bg-orange py-28 text-night">
      <div
        aria-hidden
        className="absolute inset-0 bg-[repeating-linear-gradient(0deg,transparent_0_6px,#0f0b2a10_6px_8px)]"
      />
      <div
        data-speed="-1.4"
        aria-hidden
        className="pointer-events-none absolute -right-24 -bottom-24 w-[30rem] opacity-90 sm:-right-10"
      >
        <PixelSprite sprite={BEARING} fps={10} />
      </div>
      <div className="relative mx-auto max-w-7xl px-6">
        <Stamp
          size="lg"
          tone="mint"
          sub="handover OTP ✓ · demo"
          rotate={-12}
          className="absolute -top-6 right-8 hidden md:block"
          delay={0.3}
        >
          Delivered
        </Stamp>
        <SectionHead
          kicker="Purza"
          title={t.cta.title}
          color="text-night"
          className="[&_h2]:text-night [&_h2]:text-[clamp(3rem,8vw,7rem)]"
        />
        <p className="pixel mt-4 text-[clamp(1.6rem,4vw,3.2rem)] font-bold">{t.cta.accent}</p>
        <p className="mt-6 max-w-xl text-xl">{t.cta.body}</p>
        <ButtonLink href="/demo" tone="night" size="lg" arrow className="mt-10">
          {t.cta.button}
        </ButtonLink>
      </div>
      <div aria-hidden className="absolute inset-x-0 bottom-0 h-10 bg-night/90">
        <div className="absolute inset-x-0 top-1/2 h-1 bg-[repeating-linear-gradient(90deg,var(--color-sun)_0_14px,transparent_14px_28px)]" />
        <div data-cta-rider className="absolute bottom-1 w-24">
          <div className="absolute -top-5 left-[8%] w-[28%]">
            <PixelSprite sprite={PARCEL} />
          </div>
          <PixelSprite sprite={SCOOTER} fps={8} />
        </div>
      </div>
    </section>
  );
}
