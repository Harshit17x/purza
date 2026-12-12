"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Logo } from "@/components/brand/logo";
import { PixelSprite } from "@/components/pixel/pixel-sprite";
import { SCOOTER } from "@/components/pixel/sprites";
import { buttonClass } from "@/components/ui/button";
import { cn } from "@/lib/client/cn";
import { gsap, MOTION_OK, PIXEL_CHARS, ScrollTrigger, useGSAP } from "@/lib/client/gsap";
import { LOCALES, useLocale } from "@/lib/client/locale-provider";
import { useTheme } from "@/lib/client/theme";

const LINK_COLORS = ["#ff7a1a", "#ff2e93", "#2dffb3", "#4cc9ff", "#ffd60a"];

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

/** Scramble a label through pixel glyphs back to itself. */
function scramble(el: Element | null) {
  if (!el || !window.matchMedia(MOTION_OK).matches) return;
  const text = el.getAttribute("data-label") ?? el.textContent ?? "";
  gsap.to(el, {
    duration: 0.45,
    scrambleText: { text, chars: PIXEL_CHARS, speed: 0.6, revealDelay: 0.08 },
    overwrite: true,
  });
}

/** EN / हिं / मरा as three pixel keys. */
export function LangSwitch({ className }: { className?: string }) {
  const { locale, setLocale } = useLocale();
  return (
    <div role="radiogroup" aria-label="Language" className={cn("flex gap-1", className)}>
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
              "min-w-9 px-1.5 py-1 text-xs font-bold transition-colors [transition-timing-function:steps(2)]",
              on ? "bg-sun text-ink" : "bg-night-3 text-muted hover:bg-night-4 hover:text-cream",
            )}
          >
            <span lang={l.id} className={l.id === "en" ? "pixel" : undefined}>
              {l.nativeLabel}
            </span>
          </button>
        );
      })}
    </div>
  );
}

// 9×9 pixel icons for the theme key. "x" is a lit pixel.
const SUN_ICON = [
  "....x....",
  ".x.....x.",
  "...xxx...",
  "..xxxxx..",
  "x.xxxxx.x",
  "..xxxxx..",
  "...xxx...",
  ".x.....x.",
  "....x....",
];
const MOON_ICON = [
  "...xxx...",
  ".xxx.....",
  ".xx......",
  "xxx......",
  "xxx......",
  "xxx......",
  ".xxx...x.",
  ".xxxxxxx.",
  "...xxx...",
];

function PixelIcon({ rows, className }: { rows: string[]; className?: string }) {
  return (
    <svg viewBox="0 0 9 9" aria-hidden className={cn("sprite", className)}>
      {rows.flatMap((r, y) =>
        [...r].map((c, x) =>
          c === "x" ? (
            <rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} fill="currentColor" />
          ) : null,
        ),
      )}
    </svg>
  );
}

/** Day / night key. Shows where you'll go: a sun at night, a moon by day. */
export function ThemeSwitch({ className }: { className?: string }) {
  const { t } = useLocale();
  const { theme, toggle } = useTheme();
  const light = theme === "light";
  return (
    <button
      type="button"
      onClick={(e) => toggle(e.clientX, e.clientY)}
      aria-label={light ? t.nav.toDark : t.nav.toLight}
      aria-pressed={light}
      title={light ? t.nav.toDark : t.nav.toLight}
      className={cn(
        "group grid h-9 w-9 place-items-center bg-night-3 transition-colors [transition-timing-function:steps(2)] hover:bg-sun hover:text-ink",
        light ? "text-pink" : "text-sun",
        className,
      )}
    >
      <PixelIcon
        rows={light ? MOON_ICON : SUN_ICON}
        className="h-5 w-5 transition-transform duration-300 [transition-timing-function:steps(4)] group-hover:rotate-90"
      />
    </button>
  );
}

/** A pixel grid that fills the screen square by square, then the menu scrambles in. */
function MobileMenu({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useLocale();
  const links = useLinks();
  const root = useRef<HTMLDivElement>(null);
  const COLS = 8;
  const ROWS = 14;

  useGSAP(
    () => {
      const cells = gsap.utils.toArray<HTMLElement>("[data-cell]");
      const items = gsap.utils.toArray<HTMLElement>("[data-item]");
      const reduce = !window.matchMedia(MOTION_OK).matches;
      if (open) {
        gsap.set(root.current, { visibility: "visible" });
        const tl = gsap.timeline();
        tl.fromTo(
          cells,
          { scale: 0 },
          {
            scale: 1.02,
            duration: reduce ? 0 : 0.18,
            stagger: { amount: reduce ? 0 : 0.35, from: "random" },
          },
        ).fromTo(
          items,
          { autoAlpha: 0, x: -30 },
          { autoAlpha: 1, x: 0, duration: 0.25, stagger: 0.05, ease: "steps(4)" },
          "-=0.1",
        );
        items.forEach((el, i) =>
          tl.add(() => scramble(el.querySelector("[data-label]")), 0.4 + i * 0.05),
        );
      } else {
        gsap
          .timeline()
          .to(items, { autoAlpha: 0, duration: 0.1 })
          .to(cells, {
            scale: 0,
            duration: reduce ? 0 : 0.15,
            stagger: { amount: reduce ? 0 : 0.25, from: "random" },
          })
          .set(root.current, { visibility: "hidden" });
      }
    },
    { dependencies: [open], scope: root },
  );

  return (
    <div
      ref={root}
      id="mobile-menu"
      className="invisible fixed inset-0 z-40 xl:hidden"
      aria-hidden={!open}
      onKeyDown={(e) => e.key === "Escape" && onClose()}
    >
      <div
        className="absolute inset-0 grid"
        style={{
          gridTemplateColumns: `repeat(${COLS}, 1fr)`,
          gridTemplateRows: `repeat(${ROWS}, 1fr)`,
        }}
      >
        {Array.from({ length: COLS * ROWS }, (_, i) => (
          <div
            key={i}
            data-cell
            className={(i + Math.floor(i / COLS)) % 2 ? "bg-orange" : "bg-[#ff8a33]"}
          />
        ))}
      </div>
      <nav className="relative flex h-full flex-col justify-center gap-2 px-8 pt-24 text-ink">
        {links.map((l, i) => (
          <Link
            key={l.href}
            href={l.href}
            onClick={onClose}
            tabIndex={open ? 0 : -1}
            data-item
            className="pixel flex items-baseline gap-4 text-[clamp(1.8rem,7vw,3rem)] font-bold"
          >
            <span className="text-lg opacity-60">0{i + 1}</span>
            <span data-label={l.label}>{l.label}</span>
          </Link>
        ))}
        <div data-item className="mt-8 flex items-center gap-3">
          <LangSwitch />
          <Link
            href="/demo"
            onClick={onClose}
            tabIndex={open ? 0 : -1}
            className={buttonClass("night")}
          >
            {t.nav.cta}
          </Link>
        </div>
      </nav>
    </div>
  );
}

export function Navbar() {
  const { t } = useLocale();
  const links = useLinks();
  const pathname = usePathname();
  const root = useRef<HTMLElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const block = useRef<HTMLSpanElement>(null);
  const navRef = useRef<HTMLElement>(null);
  const [open, setOpen] = useState(false);
  const [compact, setCompact] = useState(false);

  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    document.documentElement.style.overflow = open ? "hidden" : "";
  }, [open]);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      // Scroll progress: the scooter rides the track under the bar and leaves a trail.
      const st = ScrollTrigger.create({
        start: 0,
        end: "max",
        onUpdate: (self) => {
          setCompact(self.scroll() > 40);
          gsap.set("[data-trail]", { scaleX: self.progress });
          gsap.set("[data-rider]", {
            left: `${self.progress * 100}%`,
            xPercent: -50,
            scaleX: self.direction < 0 ? -1 : 1,
          });
        },
      });
      // Jelly: the whole bar skews with scroll velocity and springs back.
      mm.add(MOTION_OK, () => {
        const proxy = { skew: 0 };
        const setSkew = gsap.quickSetter(bar.current, "skewX", "deg");
        const clamp = gsap.utils.clamp(-7, 7);
        const jelly = ScrollTrigger.create({
          onUpdate: (self) => {
            const skew = clamp(self.getVelocity() / -350);
            if (Math.abs(skew) > Math.abs(proxy.skew)) {
              proxy.skew = skew;
              gsap.to(proxy, {
                skew: 0,
                duration: 0.7,
                ease: "elastic.out(1, 0.35)",
                overwrite: true,
                onUpdate: () => setSkew(proxy.skew),
              });
            }
          },
        });
        // Entrance: the bar drops in from above, in steps.
        gsap.from(bar.current, { y: -90, duration: 0.6, ease: "steps(6)" });
        return () => jelly.kill();
      });
      return () => st.kill();
    },
    { scope: root },
  );

  /** Slide the selection block under the hovered link and recolour it. */
  const hover = (el: HTMLElement, i: number) => {
    const nav = navRef.current;
    if (!nav || !block.current) return;
    const a = el.getBoundingClientRect();
    const b = nav.getBoundingClientRect();
    gsap.to(block.current, {
      x: a.left - b.left,
      width: a.width,
      backgroundColor: LINK_COLORS[i % LINK_COLORS.length],
      autoAlpha: 1,
      duration: 0.28,
      ease: "steps(5)",
    });
    scramble(el.querySelector("[data-label]"));
  };
  const leave = () => gsap.to(block.current, { autoAlpha: 0, duration: 0.15 });

  return (
    <header ref={root} className="fixed inset-x-0 top-3 z-50 flex justify-center px-3">
      <div
        ref={bar}
        className={cn(
          "px relative flex w-full items-center gap-3 bg-night-2/90 px-3 py-2 backdrop-blur-md [--pxs:var(--color-orange)]",
          "transition-[max-width] duration-500 [transition-timing-function:steps(8)]",
          compact ? "max-w-6xl" : "max-w-7xl",
        )}
      >
        <Logo />

        <nav
          ref={navRef}
          aria-label="Main"
          onMouseLeave={leave}
          className="relative ml-auto hidden items-center xl:flex"
        >
          <span
            ref={block}
            aria-hidden
            className="invisible absolute top-0 left-0 h-full w-0 opacity-0"
          />
          {links.map((l, i) => {
            const active = l.href === pathname;
            return (
              <Link
                key={l.href}
                href={l.href}
                onMouseEnter={(e) => hover(e.currentTarget, i)}
                onFocus={(e) => hover(e.currentTarget, i)}
                aria-current={active ? "page" : undefined}
                className="pixel relative px-2.5 py-2 text-sm whitespace-nowrap text-cream transition-colors hover:text-ink"
              >
                <span data-label={l.label} className="relative">
                  {l.label}
                </span>
                {active && <span className="absolute inset-x-3 -bottom-0.5 h-1 bg-orange" />}
              </Link>
            );
          })}
        </nav>

        <div className="ml-auto flex items-center gap-3 xl:ml-0">
          <ThemeSwitch />
          <LangSwitch className="hidden sm:flex" />
          <Link href="/demo" className={cn(buttonClass("orange"), "max-md:hidden")}>
            {t.nav.cta}
            <span className="animate-blink">▌</span>
          </Link>
          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            aria-expanded={open}
            aria-controls="mobile-menu"
            aria-label={open ? t.nav.close : t.nav.menu}
            className="grid h-11 w-11 place-items-center bg-sun text-ink xl:hidden"
          >
            <span className="relative block h-4 w-5">
              {[0, 1, 2].map((i) => (
                <span
                  key={i}
                  className={cn(
                    "absolute left-0 h-1 w-5 bg-ink transition-transform duration-200 [transition-timing-function:steps(3)]",
                    i === 0 && (open ? "top-1.5 rotate-45" : "top-0"),
                    i === 1 && (open ? "top-1.5 scale-x-0" : "top-1.5"),
                    i === 2 && (open ? "top-1.5 -rotate-45" : "top-3"),
                  )}
                />
              ))}
            </span>
          </button>
        </div>

        {/* Scroll track: dotted road, mint trail, scooter riding the progress. */}
        <div aria-hidden className="pointer-events-none absolute inset-x-4 -bottom-4 h-1">
          <div className="absolute inset-0 bg-[repeating-linear-gradient(90deg,color-mix(in_srgb,var(--color-cream)_25%,transparent)_0_6px,transparent_6px_12px)]" />
          <div
            data-trail
            className="absolute inset-0 origin-left scale-x-0 bg-mint shadow-[0_0_10px_#2dffb3]"
          />
          <div data-rider className="absolute -top-[22px] left-0">
            <PixelSprite sprite={SCOOTER} fps={6} className="h-6 w-9" />
          </div>
        </div>
      </div>
      <MobileMenu open={open} onClose={() => setOpen(false)} />
    </header>
  );
}
