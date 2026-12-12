"use client";

import { SectionHead } from "@/components/ui/section-head";
import { useLocale } from "@/lib/client/locale-provider";

export function Trust() {
  const { t } = useLocale();
  const points = [t.trust.gst, t.trust.proof, t.trust.otp, t.trust.returns];
  return (
    <section className="border-y border-line bg-night-2/50 py-20">
      <div className="mx-auto grid max-w-6xl gap-10 px-5 lg:grid-cols-2">
        <SectionHead kicker={t.trust.kicker} title={t.trust.title} />
        <ul className="grid gap-3 sm:grid-cols-2">
          {points.map((p) => (
            <li key={p} className="card flex items-start gap-3 p-5">
              <span
                aria-hidden
                className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-mint/15 text-sm text-mint"
              >
                ✓
              </span>
              <span className="text-cream">{p}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
