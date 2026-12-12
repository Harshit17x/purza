"use client";

import type { DataBasis } from "@purza/shared";
import Link from "next/link";
import { HonestyPill } from "@/components/ui/honesty-pill";
import { SectionHead } from "@/components/ui/section-head";
import { useLocale } from "@/lib/client/locale-provider";

export function Numbers() {
  const { t } = useLocale();
  const stats: { value: string; label: string; note: string; basis: DataBasis }[] = [
    { value: "100%", label: t.impact.parser, note: t.impact.parserNote, basis: "measured" },
    { value: "100%", label: t.impact.holdout, note: t.impact.holdoutNote, basis: "measured" },
    { value: "≤ 10 min", label: t.impact.ttfc, note: t.impact.ttfcNote, basis: "target" },
    { value: "≥ 70%", label: t.impact.match, note: t.impact.matchNote, basis: "target" },
  ];
  return (
    <section className="mx-auto max-w-6xl px-5 py-20">
      <SectionHead kicker={t.impact.kicker} title={t.impact.title} />
      <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((s) => (
          <div key={s.label} className="card p-6">
            <HonestyPill basis={s.basis} />
            <p className="display mt-5 text-4xl text-cream">{s.value}</p>
            <p className="mt-3 font-semibold text-cream">{s.label}</p>
            <p className="mt-1 text-sm text-muted">{s.note}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

export function FinalCta() {
  const { t } = useLocale();
  return (
    <section className="mx-auto max-w-6xl px-5 pb-20">
      <div className="rounded-3xl bg-orange px-6 py-14 text-center text-ink sm:px-12">
        <h2 className="display text-3xl sm:text-4xl">{t.cta.title}</h2>
        <p className="mx-auto mt-4 max-w-xl text-lg text-ink/80">{t.cta.body}</p>
        {/* Ink button on the orange panel: same in both themes. */}
        <Link
          href="/demo"
          className="mt-8 inline-flex h-12 items-center rounded-full bg-ink px-6 font-semibold text-[#fff4e6] transition hover:brightness-150"
        >
          {t.cta.button}
        </Link>
      </div>
    </section>
  );
}
