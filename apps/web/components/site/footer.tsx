"use client";

import Link from "next/link";
import { LogoMark } from "@/components/brand/logo";
import { useLocale } from "@/lib/client/locale-provider";

/** `compact` drops the big wordmark (the landing page ends on its own wordmark act). */
export function Footer({ compact = false }: { compact?: boolean }) {
  const { t } = useLocale();
  const links = [
    { href: "/demo", label: t.nav.demo },
    { href: "/control-room", label: t.nav.controlRoom },
    { href: "/supplier", label: t.nav.suppliers },
    { href: "/about", label: t.nav.about },
  ];
  return (
    <footer className="relative overflow-hidden bg-brown text-paper">
      <div className="mx-auto grid max-w-7xl gap-10 px-6 pt-16 pb-8 md:grid-cols-[1.4fr_1fr]">
        <div className="space-y-4">
          <p className="max-w-md text-xl font-semibold">{t.footer.tagline}</p>
          <p className="max-w-md text-sm text-paper/65">{t.footer.honesty}</p>
        </div>
        <ul className="grid grid-cols-2 gap-x-6 gap-y-2 self-start text-lg font-semibold">
          {links.map((l) => (
            <li key={l.href}>
              <Link
                href={l.href}
                className="decoration-amber decoration-[3px] underline-offset-4 hover:underline"
              >
                {l.label}
              </Link>
            </li>
          ))}
        </ul>
      </div>
      {!compact && (
        <div className="mx-auto flex max-w-7xl items-end gap-4 px-6" aria-hidden>
          <span className="display -mb-[0.12em] text-[clamp(5rem,22vw,19rem)] text-orange">
            Purza
          </span>
          <LogoMark className="mb-8 hidden h-24 w-24 animate-spin-slow sm:block" />
        </div>
      )}
      <div className="border-t border-paper/15">
        <p className="mx-auto max-w-7xl px-6 py-5 font-mono text-xs text-paper/55">
          {t.footer.built}
        </p>
      </div>
    </footer>
  );
}
