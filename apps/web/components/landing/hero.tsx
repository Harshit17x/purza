"use client";

import { ButtonLink } from "@/components/ui/button";
import { HonestyPill } from "@/components/ui/honesty-pill";
import { useLocale } from "@/lib/client/locale-provider";

/** A two-message example: what a fitter sends, what Purza answers. */
function ExampleChat() {
  const { t } = useLocale();
  return (
    <figure className="card p-5 sm:p-6">
      <div className="flex items-center gap-2 border-b border-line pb-4">
        <span className="h-2.5 w-2.5 rounded-full bg-mint" aria-hidden />
        <span className="text-sm font-semibold text-cream">Purza</span>
        <span className="text-sm text-muted">· WhatsApp</span>
      </div>
      <div className="mt-5 space-y-3">
        <p className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-sm bg-night-3 px-4 py-2.5 text-cream">
          {t.hero.chatYou}
        </p>
        <p className="w-fit max-w-[85%] rounded-2xl rounded-bl-sm border border-orange/30 bg-orange/10 px-4 py-2.5 text-cream">
          {t.hero.chatPurza}
        </p>
      </div>
      <figcaption className="mt-5 flex items-center gap-2 text-sm text-muted">
        <HonestyPill basis="simulated" />
        {t.hero.chatNote}
      </figcaption>
    </figure>
  );
}

export function Hero() {
  const { t } = useLocale();
  return (
    <section className="mx-auto grid max-w-6xl items-center gap-12 px-5 pt-16 pb-20 sm:pt-24 lg:grid-cols-[1.1fr_0.9fr]">
      <div>
        <p className="eyebrow">{t.hero.kicker}</p>
        <h1 className="display mt-4 text-4xl text-cream sm:text-6xl">{t.hero.title}</h1>
        <p className="mt-5 max-w-xl text-lg text-muted sm:text-xl">{t.hero.sub}</p>
        <div className="mt-8 flex flex-wrap gap-3">
          <ButtonLink href="/demo" size="lg">
            {t.hero.ctaPrimary}
          </ButtonLink>
          <ButtonLink href="#play" tone="secondary" size="lg">
            {t.hero.ctaSecondary}
          </ButtonLink>
        </div>
        <p className="mt-8 flex flex-wrap items-center gap-2 text-sm text-muted">
          <span className="code text-base text-cream">≤ 10 min</span>
          {t.hero.stat}
          <HonestyPill basis="target" />
        </p>
      </div>
      <ExampleChat />
    </section>
  );
}
