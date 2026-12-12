"use client";

import Link from "next/link";
import { useLocale } from "@/lib/client/locale-provider";
import { HonestyPill } from "@/components/ui/badges";

export function Footer() {
  const { t } = useLocale();

  return (
    <footer className="border-t border-border-subtle bg-deep">
      <div className="mx-auto max-w-[var(--container-landing)] space-y-6 px-4 py-10 md:px-8">
        <div className="flex flex-wrap items-start justify-between gap-6">
          <div className="max-w-md space-y-2">
            <div className="flex items-baseline gap-2.5">
              <span className="font-display text-lg font-semibold text-fg">{t.brand.name}</span>
              <span className="type-devanagari text-xs text-fg/60">{t.brand.devanagari}</span>
            </div>
            <p className="text-sm text-fg-secondary">{t.brand.tagline}</p>
            <p className="type-mono text-xs text-fg-muted">
              Hingna MIDC · Butibori MIDC · MIHAN SEZ
            </p>
          </div>

          <div className="flex flex-wrap gap-6 text-sm text-fg-secondary">
            <Link href="/demo" prefetch={false} className="hover:text-fg">
              {t.nav.demo}
            </Link>
            <Link href="/control-room" prefetch={false} className="hover:text-fg">
              {t.nav.controlRoom}
            </Link>
            <Link href="/supplier" prefetch={false} className="hover:text-fg">
              {t.nav.suppliers}
            </Link>
            <Link href="/about" prefetch={false} className="hover:text-fg">
              {t.nav.about}
            </Link>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-border-subtle pt-6 text-xs text-fg-muted">
          <div className="flex flex-wrap items-center gap-2">
            <span>Every metric carries its basis:</span>
            <HonestyPill basis="measured" />
            <HonestyPill basis="simulated" />
            <HonestyPill basis="target" />
          </div>
          <span>Night Shift Design System · Nagpur Industrial Cluster Network</span>
        </div>
      </div>
    </footer>
  );
}
