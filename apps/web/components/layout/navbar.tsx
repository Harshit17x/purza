"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { ArrowRight, Menu, X } from "lucide-react";
import { cn } from "@/lib/client/cn";
import { useLocale } from "@/lib/client/locale-provider";
import { buttonClasses } from "@/components/ui/button";
import { LangToggle, ThemeToggle } from "@/components/ui/toggles";

export function Navbar({
  variant = "marketing",
  showThemeToggle = false,
  showLangToggle = false,
  rightSlot,
  className,
}: {
  variant?: "marketing" | "app";
  showThemeToggle?: boolean;
  showLangToggle?: boolean;
  rightSlot?: ReactNode;
  className?: string;
}) {
  const { t } = useLocale();
  const [mobileOpen, setMobileOpen] = useState(false);

  const links =
    variant === "marketing"
      ? [
          { href: "/#how-it-works", label: t.nav.howItWorks },
          { href: "/demo", label: t.nav.demo },
          { href: "/supplier", label: t.nav.suppliers },
          { href: "/about", label: t.nav.about },
        ]
      : [
          { href: "/demo", label: t.nav.demo },
          { href: "/control-room", label: t.nav.controlRoom },
          { href: "/supplier", label: t.nav.suppliers },
        ];

  return (
    <header
      className={cn(
        "purza-glass-nav sticky top-0 z-40 border-b border-border-subtle backdrop-blur-md",
        className,
      )}
    >
      <div
        className={cn(
          "mx-auto flex items-center justify-between gap-4 px-4 py-3 md:px-6",
          variant === "marketing" && "max-w-[var(--container-landing)] md:px-8",
        )}
      >
        <div className="flex items-baseline gap-2.5">
          <Link href="/" className="font-display text-xl font-semibold tracking-tight text-fg">
            {t.brand.name}
          </Link>
          <span className="type-devanagari text-xs text-fg/60">{t.brand.devanagari}</span>
        </div>

        <nav aria-label="Primary navigation" className="hidden items-center gap-6 md:flex">
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              prefetch={false}
              className="text-sm font-medium text-fg-secondary transition-colors hover:text-fg"
            >
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          {showLangToggle && <LangToggle className="hidden sm:inline-flex" />}
          {showThemeToggle && <ThemeToggle compact className="hidden sm:inline-flex" />}
          {rightSlot}
          {variant === "marketing" && !rightSlot && (
            <Link
              href="/demo"
              prefetch={false}
              className={buttonClasses({
                variant: "primary",
                size: "sm",
                className: "hidden sm:inline-flex",
              })}
            >
              <span>{t.nav.watchItWork}</span>
              <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} />
            </Link>
          )}
          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-expanded={mobileOpen}
            aria-label={mobileOpen ? "Close navigation menu" : "Open navigation menu"}
            className="inline-flex items-center justify-center rounded-[var(--radius-button)] border border-border-subtle bg-surface p-2 text-fg md:hidden"
          >
            {mobileOpen ? (
              <X className="h-4 w-4" strokeWidth={1.5} />
            ) : (
              <Menu className="h-4 w-4" strokeWidth={1.5} />
            )}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="border-t border-border-subtle bg-canvas px-4 py-4 md:hidden">
          <nav aria-label="Mobile navigation" className="flex flex-col gap-3">
            {links.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                prefetch={false}
                onClick={() => setMobileOpen(false)}
                className="rounded-[var(--radius-input)] px-2 py-1.5 text-sm font-medium text-fg-secondary hover:bg-elevated hover:text-fg"
              >
                {link.label}
              </Link>
            ))}
          </nav>
          {(showLangToggle || showThemeToggle) && (
            <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-border-subtle pt-3">
              {showLangToggle && <LangToggle />}
              {showThemeToggle && <ThemeToggle />}
            </div>
          )}
        </div>
      )}
    </header>
  );
}
