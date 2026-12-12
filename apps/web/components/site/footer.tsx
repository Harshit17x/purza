"use client";

import Link from "next/link";
import { PixelSprite } from "@/components/pixel/pixel-sprite";
import { FACTORY, SHOP } from "@/components/pixel/sprites";
import { useLocale } from "@/lib/client/locale-provider";

const SKYLINE = [FACTORY, SHOP, FACTORY, FACTORY, SHOP, FACTORY, SHOP, FACTORY, FACTORY, SHOP];

export function Footer() {
  const { t } = useLocale();
  const links = [
    { href: "/demo", label: t.nav.demo },
    { href: "/control-room", label: t.nav.controlRoom },
    { href: "/supplier", label: t.nav.suppliers },
    { href: "/about", label: t.nav.about },
  ];
  return (
    <footer className="relative overflow-hidden bg-night-2">
      {/* Night skyline of the industrial estate. */}
      <div
        aria-hidden
        className="flex items-end justify-between gap-2 overflow-hidden px-2 opacity-90"
      >
        {SKYLINE.map((s, i) => (
          <PixelSprite
            key={i}
            sprite={s}
            fps={s === FACTORY ? 1.5 + (i % 3) * 0.5 : 0}
            className={s === FACTORY ? "h-16 w-24 shrink-0" : "h-12 w-14 shrink-0"}
          />
        ))}
      </div>
      <div className="h-2 bg-[repeating-linear-gradient(90deg,var(--color-sun)_0_16px,transparent_16px_32px)] opacity-70" />
      <div className="mx-auto grid max-w-7xl gap-10 px-6 pt-14 pb-8 md:grid-cols-[1.4fr_1fr]">
        <div className="space-y-4">
          <p className="max-w-md text-xl font-semibold">{t.footer.tagline}</p>
          <p className="max-w-md text-sm text-muted">{t.footer.honesty}</p>
        </div>
        <ul className="pixel grid grid-cols-2 gap-x-6 gap-y-2 self-start text-lg">
          {links.map((l) => (
            <li key={l.href}>
              <Link href={l.href} className="hover:bg-orange hover:text-night">
                → {l.label}
              </Link>
            </li>
          ))}
        </ul>
      </div>
      <div className="mx-auto max-w-7xl px-6" aria-hidden>
        <p className="pixel glow-orange -mb-[0.18em] flex text-[clamp(4rem,19vw,17rem)] leading-none font-bold text-orange">
          {"PURZA".split("").map((c, i) => (
            <span
              key={i}
              className="inline-block transition-transform duration-200 [transition-timing-function:steps(3)] hover:-translate-y-6 hover:text-pink"
            >
              {c}
            </span>
          ))}
        </p>
      </div>
      <div className="border-t border-line">
        <p className="pixel mx-auto max-w-7xl px-6 py-5 text-sm text-muted">{t.footer.built}</p>
      </div>
    </footer>
  );
}
