"use client";

import { motion } from "motion/react";
import type { DataBasis } from "@purza/shared";
import { CountUp } from "@/components/ui/count-up";
import { HonestyPill } from "@/components/ui/honesty-pill";
import { useLocale } from "@/lib/client/locale-provider";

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
              className={`pop-lg flex flex-col rounded-[1.75rem] p-6 ${s.bg}`}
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
