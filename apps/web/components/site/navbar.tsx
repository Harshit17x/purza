"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { ArrowUpRight, Menu, X, Globe2, ChevronDown } from "lucide-react";
import { LOCALES, useLocale } from "@/lib/client/locale-provider";
export function Mark() {
  return (
    <Link href="/" className="wordmark" aria-label="Purza home">
      <svg width="35" height="37" viewBox="0 0 36 38" fill="none" aria-hidden>
        <path
          d="M3 11 18 2l15 9v16l-15 9-6-3.6v-8L18 28l8-5V15l-8-5-8 5v16l-7-4z"
          fill="currentColor"
        />
        <path d="m14 17 4-2.5 4 2.5v4l-4 2.5-4-2.5z" fill="currentColor" />
      </svg>
      Purza
    </Link>
  );
}
export function SiteLinks({ footer = false }: { footer?: boolean }) {
  const { t } = useLocale();
  const path = usePathname();
  return (
    <>
      {[
        ["/about", t.nav.howItWorks],
        ["/supplier", t.nav.suppliers],
        ["/network", t.geo.directory],
        ["/live", t.nav.live],
        ["/control-room", t.nav.controlRoom],
        ...(footer
          ? [
              ["/buyer", t.nav.cta],
              ["/demo", t.nav.demo],
            ]
          : []),
      ].map(([href, label]) => (
        <Link key={href} href={href!} aria-current={path === href ? "page" : undefined}>
          {label}
        </Link>
      ))}
    </>
  );
}
export function Navbar() {
  const [open, setOpen] = useState(false);
  const { locale, setLocale, t } = useLocale();
  return (
    <header
      className="mast"
      onKeyDown={(e) => {
        if (e.key === "Escape") setOpen(false);
      }}
    >
      <div className="wrap mast-inner">
        <Mark />
        <nav
          aria-label="Main"
          className="mast-links"
          data-open={open}
          onClick={() => setOpen(false)}
        >
          <SiteLinks />
          <Link className="small-only" href="/demo">
            {t.nav.demo}
          </Link>
        </nav>
        <div className="mast-tools">
          <label className="language">
            <Globe2 size={16} />
            {LOCALES.find((l) => l.id === locale)?.nativeLabel}
            <ChevronDown size={14} />
            <select
              aria-label="Language"
              value={locale}
              onChange={(e) => setLocale(e.target.value as typeof locale)}
            >
              {LOCALES.map((l) => (
                <option value={l.id} key={l.id}>
                  {l.label}
                </option>
              ))}
            </select>
          </label>
          <Link className="action mint" href="/buyer">
            {t.nav.cta} <ArrowUpRight size={17} />
          </Link>
          <button
            className="small-only"
            onClick={() => setOpen(!open)}
            aria-label={open ? t.nav.close : t.nav.menu}
            aria-expanded={open}
          >
            {open ? <X /> : <Menu />}
          </button>
        </div>
      </div>
    </header>
  );
}
