"use client";

import { motion } from "motion/react";
import type { DataBasis } from "@purza/shared";
import { CountUp } from "@/components/ui/count-up";
import { ButtonLink } from "@/components/ui/button";
import { HonestyPill } from "@/components/ui/honesty-pill";
import { BearingArt } from "@/components/brand/bearing-art";
import { useLocale } from "@/lib/client/locale-provider";
import { Stamp } from "@/components/ui/stamp";

type Stat = {
  value: number;
  prefix?: string;
  suffix: string;
  label: string;
  note: string;
  basis: DataBasis;
  bg: string;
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
      bg: "bg-lime",
    },
    {
      value: 100,
      suffix: "%",
      label: t.impact.holdout,
      note: t.impact.holdoutNote,
      basis: "measured",
      bg: "bg-sky-soft",
    },
    {
      value: 10,
      prefix: "≤ ",
      suffix: " min",
      label: t.impact.ttfc,
      note: t.impact.ttfcNote,
      basis: "target",
      bg: "bg-orange-soft",
    },
    {
      value: 70,
      prefix: "≥ ",
      suffix: "%",
      label: t.impact.match,
      note: t.impact.matchNote,
      basis: "target",
      bg: "bg-pink-soft",
    },
  ];
  return (
    <section className="bg-paper-2 py-24">
      <div className="mx-auto max-w-7xl px-6">
        <p className="font-mono text-sm font-semibold tracking-widest text-teal-deep uppercase">
          {t.impact.kicker}
        </p>
        <h2 className="display mt-3 text-[clamp(2.4rem,5vw,4.2rem)]">{t.impact.title}</h2>
        <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {stats.map((s, i) => (
            <motion.div
              key={s.label}
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.08 }}
              whileHover={{ y: -6, rotate: i % 2 ? 1 : -1 }}
              className={`pop-lg perf flex flex-col rounded-[1.25rem] p-6 pt-11 [--perf-bg:var(--color-paper-2)] ${s.bg}`}
            >
              <HonestyPill basis={s.basis} className="self-start" />
              <p className="display mt-6 text-6xl">
                {s.prefix}
                <CountUp value={s.value} />
                <span className="text-4xl">{s.suffix}</span>
              </p>
              <p className="mt-4 text-lg font-semibold">{s.label}</p>
              <p className="mt-1 font-mono text-sm text-ink-2">{s.note}</p>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}

export function FinalCta() {
  const { t } = useLocale();
  return (
    <section className="relative overflow-hidden bg-orange py-28">
      <div className="pointer-events-none absolute -right-28 -bottom-28 w-[28rem] opacity-90 sm:-right-16">
        <BearingArt />
      </div>
      <div className="relative mx-auto max-w-7xl px-6">
        <Stamp
          size="lg"
          sub="handover OTP ✓ · demo"
          rotate={-12}
          className="absolute top-0 right-8 hidden md:block"
          delay={0.4}
        >
          Delivered
        </Stamp>
        <h2 className="display max-w-4xl text-[clamp(3rem,8vw,7.5rem)] leading-[0.9]">
          {t.cta.title}
          <br />
          <span className="font-serif font-normal italic">{t.cta.accent}</span>
        </h2>
        <p className="mt-8 max-w-xl text-xl">{t.cta.body}</p>
        <ButtonLink href="/demo" tone="ink" size="lg" arrow className="mt-10">
          {t.cta.button}
        </ButtonLink>
      </div>
    </section>
  );
}
