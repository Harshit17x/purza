"use client";

import { SectionHead } from "@/components/ui/section-head";
import { useLocale } from "@/lib/client/locale-provider";

export function Who() {
  const { t } = useLocale();
  const people = [
    [t.who.p1t, t.who.p1b],
    [t.who.p2t, t.who.p2b],
    [t.who.p3t, t.who.p3b],
  ] as const;
  return (
    <section className="mx-auto max-w-6xl px-5 py-20">
      <SectionHead kicker={t.who.kicker} title={t.who.title} />
      <div className="mt-10 grid gap-4 md:grid-cols-3">
        {people.map(([title, body]) => (
          <div key={title} className="card p-6">
            <h3 className="text-lg font-semibold text-cream">{title}</h3>
            <p className="mt-2 text-muted">{body}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
