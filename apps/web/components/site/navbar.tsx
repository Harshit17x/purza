"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  AnimatePresence,
  motion,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
} from "motion/react";
import { useEffect, useState } from "react";
import { Logo } from "@/components/brand/logo";
import { Arrow, buttonClass } from "@/components/ui/button";
import { cn } from "@/lib/client/cn";
import { LOCALES, useLocale } from "@/lib/client/locale-provider";
import { useTheme } from "@/lib/client/theme";

const SPRING = { type: "spring", stiffness: 420, damping: 34 } as const;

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

/** EN / हिं / मरा with a thumb that slides between options. */
export function LangSwitch({ id, className }: { id: string; className?: string }) {
  const { locale, setLocale } = useLocale();
  return (
    <div
      role="radiogroup"
      aria-label="Language"
      className={cn("relative flex rounded-full border-2 border-ink bg-cream p-0.5", className)}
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
              "relative z-10 min-w-9 rounded-full px-2.5 py-1 text-xs font-bold transition-colors",
              on ? "text-coal" : "text-ink/60 hover:text-ink",
            )}
          >
            {on && (
              <motion.span
                layoutId={`lang-thumb-${id}`}
                transition={SPRING}
                className="absolute inset-0 -z-10 rounded-full bg-lime"
              />
            )}
            <span lang={l.id}>{l.nativeLabel}</span>
          </button>
        );
      })}
    </div>
  );
}

/** Sun / moon sticker button. Shows where you'll go: a moon on paper, a sun at night. */
export function ThemeSwitch({ className }: { className?: string }) {
  const { t } = useLocale();
  const { theme, toggle } = useTheme();
  const dark = theme === "dark";
  const label = dark ? t.nav.toLight : t.nav.toDark;
  return (
    <button
      type="button"
      onClick={(e) => toggle(e.clientX, e.clientY)}
      aria-label={label}
      aria-pressed={dark}
      title={label}
      className={cn(
        "pop group grid h-11 w-11 place-items-center rounded-full bg-cream transition-transform hover:-rotate-12",
        className,
      )}
    >
      <svg
        viewBox="0 0 24 24"
        aria-hidden
        className="h-5 w-5"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {dark ? (
          <>
            <circle cx="12" cy="12" r="4.5" fill="var(--color-lime)" stroke="var(--color-ink)" />
            <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
          </>
        ) : (
          <path
            d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5Z"
            fill="var(--color-violet)"
            stroke="var(--color-ink)"
          />
        )}
      </svg>
    </button>
  );
}

function Burger({ open }: { open: boolean }) {
  const line = "origin-center transition-transform duration-300 ease-[var(--ease-out-expo)]";
  return (
    <svg viewBox="0 0 24 24" className="h-6 w-6" aria-hidden>
      <g
        stroke="currentColor"
        strokeWidth="2.6"
        strokeLinecap="round"
        style={{ transformBox: "fill-box" }}
      >
        <line
          x1="4"
          y1="7"
          x2="20"
          y2="7"
          className={line}
          style={{
            transformOrigin: "12px 12px",
            transform: open ? "translateY(5px) rotate(45deg)" : "none",
          }}
        />
        <line
          x1="4"
          y1="12"
          x2="20"
          y2="12"
          className={cn(line, "transition-opacity")}
          style={{ opacity: open ? 0 : 1 }}
        />
        <line
          x1="4"
          y1="17"
          x2="20"
          y2="17"
          className={line}
          style={{
            transformOrigin: "12px 12px",
            transform: open ? "translateY(-5px) rotate(-45deg)" : "none",
          }}
        />
      </g>
    </svg>
  );
}

export function Navbar() {
  const { t } = useLocale();
  const links = useLinks();
  const pathname = usePathname();
  const reduce = useReducedMotion();
  const { scrollY } = useScroll();
  const [floating, setFloating] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [hover, setHover] = useState<string | null>(null);
  const [open, setOpen] = useState(false);

  useMotionValueEvent(scrollY, "change", (y) => {
    const prev = scrollY.getPrevious() ?? 0;
    setFloating(y > 24);
    // Hide while scrolling down past the hero; any upward scroll brings it back.
    setHidden(!open && y > 480 && y > prev + 4);
    if (y < prev - 4) setHidden(false);
  });

  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  const isActive = (href: string) =>
    href.startsWith("/#") ? false : pathname === href || pathname.startsWith(`${href}/`);

  return (
    <>
      <motion.header
        initial={reduce ? false : { y: -90, opacity: 0 }}
        animate={{ y: hidden ? -110 : 0, opacity: 1 }}
        transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
        className="fixed inset-x-0 top-0 z-50 flex justify-center px-3 pt-3"
      >
        <motion.nav
          layout
          transition={SPRING}
          aria-label="Main"
          className={cn(
            "flex w-full items-center justify-between gap-4 rounded-full px-4 py-2 transition-[background-color,box-shadow,border-color] duration-300",
            floating
              ? "pop max-w-6xl bg-cream/90 backdrop-blur-md"
              : "max-w-7xl border-2 border-transparent bg-transparent",
          )}
        >
          {/* Over the open orange menu the wordmark stays dark in both themes. */}
          <Logo className={open ? "[&_.text-ink]:text-coal" : undefined} />

          <ul className="hidden items-center gap-1 lg:flex" onMouseLeave={() => setHover(null)}>
            {links.map((l) => (
              <li key={l.href} className="relative">
                <Link
                  href={l.href}
                  onMouseEnter={() => setHover(l.href)}
                  onFocus={() => setHover(l.href)}
                  aria-current={isActive(l.href) ? "page" : undefined}
                  className="relative z-10 block rounded-full px-3.5 py-2 text-[0.95rem] font-semibold hover:text-coal focus-visible:text-coal"
                >
                  {l.label}
                  {isActive(l.href) && (
                    <motion.span
                      layoutId="nav-active"
                      transition={SPRING}
                      className="absolute inset-x-3 -bottom-0.5 h-[3px] rounded-full bg-orange"
                    />
                  )}
                </Link>
                <AnimatePresence>
                  {hover === l.href && (
                    <motion.span
                      layoutId="nav-hover"
                      initial={{ opacity: 0, scale: 0.85 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.85 }}
                      transition={SPRING}
                      className="absolute inset-0 rounded-full bg-lime"
                    />
                  )}
                </AnimatePresence>
              </li>
            ))}
          </ul>

          <div className="flex items-center gap-2">
            <LangSwitch id="desktop" className="hidden sm:flex" />
            <ThemeSwitch />
            <Link href="/demo" className={cn(buttonClass("orange"), "max-md:hidden")}>
              {t.nav.cta}
              <Arrow />
            </Link>
            <button
              type="button"
              className="pop grid h-11 w-11 place-items-center rounded-full bg-cream lg:hidden"
              aria-expanded={open}
              aria-controls="mobile-menu"
              aria-label={open ? t.nav.close : t.nav.menu}
              onClick={() => setOpen((o) => !o)}
            >
              <Burger open={open} />
            </button>
          </div>
        </motion.nav>
      </motion.header>

      <AnimatePresence>
        {open && (
          <motion.div
            id="mobile-menu"
            initial={{ clipPath: "circle(0% at calc(100% - 40px) 40px)" }}
            animate={{ clipPath: "circle(150% at calc(100% - 40px) 40px)" }}
            exit={{ clipPath: "circle(0% at calc(100% - 40px) 40px)" }}
            transition={{ duration: 0.55, ease: [0.65, 0, 0.35, 1] }}
            className="fixed inset-0 z-40 flex flex-col justify-between bg-orange px-6 pt-28 pb-10 lg:hidden"
          >
            <ul className="space-y-1">
              {links.map((l, i) => (
                <motion.li
                  key={l.href}
                  initial={{ y: 40, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  transition={{ delay: 0.15 + i * 0.06, ease: [0.22, 1, 0.36, 1], duration: 0.5 }}
                >
                  <Link
                    href={l.href}
                    onClick={() => setOpen(false)}
                    className="display block py-1 text-5xl hover:text-paper sm:text-6xl"
                  >
                    {l.label}
                  </Link>
                </motion.li>
              ))}
            </ul>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.5 }}
              className="flex flex-wrap items-center gap-3"
            >
              <LangSwitch id="mobile" />
              <Link href="/demo" className={buttonClass("ink", "lg")}>
                {t.nav.cta}
                <Arrow />
              </Link>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
