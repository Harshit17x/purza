"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Logo } from "@/components/brand/logo";
import { buttonClass } from "@/components/ui/button";
import { cn } from "@/lib/client/cn";
import { LOCALES, useLocale } from "@/lib/client/locale-provider";
import { useTheme } from "@/lib/client/theme";

function useLinks() {
  const { t } = useLocale();
  return [
    { href: "/#how", label: t.nav.howItWorks },
    { href: "/demo", label: t.nav.demo },
    { href: "/control-room", label: t.nav.controlRoom },
    { href: "/supplier", label: t.nav.suppliers },
    { href: "/about", label: t.nav.about },
  ];
}

/** EN / हिं / मरा as a small segmented control. */
export function LangSwitch({ className }: { className?: string }) {
  const { locale, setLocale } = useLocale();
  return (
    <div
      role="radiogroup"
      aria-label="Language"
      className={cn("flex rounded-full border border-line p-0.5", className)}
    >
      {LOCALES.map((l) => {
        const on = l.id === locale;
        return (
          <button
            key={l.id}
            type="button"
            role="radio"
            aria-checked={on}
            aria-label={l.label}
            onClick={() => setLocale(l.id)}
            className={cn(
              "min-w-9 rounded-full px-2 py-1 text-xs font-semibold transition-colors",
              on ? "bg-night-3 text-cream" : "text-muted hover:text-cream",
            )}
          >
            <span lang={l.id}>{l.nativeLabel}</span>
          </button>
        );
      })}
    </div>
  );
}

/** Sun / moon button. Shows where you'll go: a sun in dark mode, a moon in light mode. */
export function ThemeSwitch({ className }: { className?: string }) {
  const { t } = useLocale();
  const { theme, toggle } = useTheme();
  const light = theme === "light";
  const label = light ? t.nav.toDark : t.nav.toLight;
  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={label}
      aria-pressed={light}
      title={label}
      className={cn(
        "grid h-9 w-9 place-items-center rounded-full border border-line text-muted transition-colors hover:text-cream",
        className,
      )}
    >
      <svg
        viewBox="0 0 24 24"
        aria-hidden
        className="h-[18px] w-[18px]"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      >
        {light ? (
          <path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5Z" />
        ) : (
          <>
            <circle cx="12" cy="12" r="4" />
            <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
          </>
        )}
      </svg>
    </button>
  );
}

export function Navbar() {
  const { t } = useLocale();
  const links = useLinks();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  // Close the menu on navigation and on Escape.
  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <header className="sticky top-0 z-50 border-b border-line bg-night/85 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-6 px-5">
        <Logo />
        <nav aria-label="Main" className="hidden items-center gap-1 lg:flex">
          {links.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              aria-current={l.href === pathname ? "page" : undefined}
              className="rounded-full px-3 py-1.5 text-sm text-muted transition-colors hover:text-cream aria-[current=page]:text-cream"
            >
              {l.label}
            </Link>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-2">
          <LangSwitch className="hidden sm:flex" />
          <ThemeSwitch />
          <Link href="/demo" className={cn(buttonClass("primary"), "max-md:hidden")}>
            {t.nav.cta}
          </Link>
          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            aria-expanded={open}
            aria-controls="mobile-menu"
            aria-label={open ? t.nav.close : t.nav.menu}
            className="grid h-9 w-9 place-items-center rounded-full border border-line text-cream lg:hidden"
          >
            <svg
              viewBox="0 0 24 24"
              aria-hidden
              className="h-[18px] w-[18px]"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            >
              {open ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
            </svg>
          </button>
        </div>
      </div>

      {open && (
        <div id="mobile-menu" className="border-t border-line bg-night lg:hidden">
          <nav aria-label="Mobile" className="mx-auto flex max-w-6xl flex-col px-5 py-3">
            {links.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                onClick={() => setOpen(false)}
                className="border-b border-line py-3 text-base text-cream last:border-0"
              >
                {l.label}
              </Link>
            ))}
            <div className="flex items-center justify-between gap-3 py-3">
              <LangSwitch />
              <Link href="/demo" className={buttonClass("primary")}>
                {t.nav.cta}
              </Link>
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}
