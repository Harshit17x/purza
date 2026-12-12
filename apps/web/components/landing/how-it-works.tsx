"use client";

import { SectionHead } from "@/components/ui/section-head";
import { useLocale } from "@/lib/client/locale-provider";

export function HowItWorks() {
  const { t } = useLocale();
  const steps = [
    [t.how.s1t, t.how.s1b],
    [t.how.s2t, t.how.s2b],
    [t.how.s3t, t.how.s3b],
    [t.how.s4t, t.how.s4b],
  ] as const;
  return (
    <section id="how" className="mx-auto max-w-6xl scroll-mt-20 px-5 py-20">
      <SectionHead kicker={t.how.kicker} title={t.how.title} />
      <ol className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {steps.map(([title, body], i) => (
          <li key={title} className="card p-6">
            <span className="grid h-8 w-8 place-items-center rounded-full bg-orange text-sm font-bold text-ink">
              {i + 1}
            </span>
            <h3 className="mt-4 text-lg font-semibold text-cream">{title}</h3>
            <p className="mt-2 text-muted">{body}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}
