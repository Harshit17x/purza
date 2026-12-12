"use client";

import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { useLocale } from "@/lib/client/locale-provider";

export function Footer() {
  const { t } = useLocale();
  const links = [
    { href: "/demo", label: t.nav.demo },
    { href: "/control-room", label: t.nav.controlRoom },
    { href: "/supplier", label: t.nav.suppliers },
    { href: "/about", label: t.nav.about },
  ];
  return (
    <footer className="border-t border-line">
      <div className="mx-auto grid max-w-6xl gap-8 px-5 py-12 md:grid-cols-[1.5fr_1fr]">
        <div className="space-y-3">
          <Logo />
          <p className="max-w-md text-muted">{t.footer.tagline}</p>
          <p className="max-w-md text-sm text-muted">{t.footer.honesty}</p>
        </div>
        <ul className="grid grid-cols-2 gap-x-6 gap-y-2 self-start text-sm">
          {links.map((l) => (
            <li key={l.href}>
              <Link href={l.href} className="text-muted transition-colors hover:text-cream">
                {l.label}
              </Link>
            </li>
          ))}
        </ul>
      </div>
      <p className="mx-auto max-w-6xl border-t border-line px-5 py-5 text-sm text-muted">
        {t.footer.built}
      </p>
    </footer>
  );
}
