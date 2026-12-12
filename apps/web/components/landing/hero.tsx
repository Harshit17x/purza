"use client";

import { useRef, type ReactNode } from "react";
import { PixelSprite } from "@/components/pixel/pixel-sprite";
import { BEACON, BEARING, FACTORY, SCOOTER, SHOP, SMOKE, STAR } from "@/components/pixel/sprites";
import { ButtonLink } from "@/components/ui/button";
import { HonestyPill } from "@/components/ui/honesty-pill";
import { Stamp } from "@/components/ui/stamp";
import { cn } from "@/lib/client/cn";
import { gsap, MOTION_OK, useGSAP } from "@/lib/client/gsap";
import { useLocale } from "@/lib/client/locale-provider";

function Chip({
  children,
  className,
  tone,
  speed,
}: {
  children: ReactNode;
  className: string;
  tone: string;
  speed: number;
}) {
  return (
    <div data-speed={speed} data-depth={speed} className={cn("absolute z-20", className)}>
      <div
        data-float
        className={cn("px px-sm code px-2.5 py-1 text-sm whitespace-nowrap text-night", tone)}
      >
        {children}
      </div>
    </div>
  );
}

const STARS = [
  [8, 12],
  [22, 6],
  [40, 18],
  [58, 4],
  [70, 22],
  [86, 10],
  [14, 34],
  [48, 30],
  [92, 36],
] as const;

export function Hero() {
  const { t } = useLocale();
  const root = useRef<HTMLElement>(null);
  const scene = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(MOTION_OK, () => {
        // Headline: each line steps up, then the accent types itself in.
        const tl = gsap.timeline({ delay: 0.2 });
        tl.from("[data-line]", { yPercent: 105, duration: 0.5, ease: "steps(6)", stagger: 0.12 })
          .from("[data-accent]", {
            clipPath: "inset(0 100% 0 0)",
            duration: 0.9,
            ease: "steps(11)",
          })
          .from("[data-scribble]", { scaleX: 0, duration: 0.5, ease: "steps(8)" }, "-=0.2")
          .from(
            "[data-reveal]",
            { autoAlpha: 0, y: 24, duration: 0.4, ease: "steps(4)", stagger: 0.1 },
            "-=0.4",
          );

        // Scene: scooter loops along the road, smoke rises from the chimneys.
        gsap.fromTo(
          "[data-scooter]",
          { xPercent: -120 },
          { xPercent: 560, duration: 7, ease: "none", repeat: -1 },
        );
        gsap.utils.toArray<HTMLElement>("[data-smoke]").forEach((el, i) => {
          gsap.fromTo(
            el,
            { y: 0, autoAlpha: 0.9, scale: 0.6 },
            {
              y: -70,
              autoAlpha: 0,
              scale: 1.6,
              duration: 2.6,
              ease: "steps(10)",
              repeat: -1,
              delay: i * 0.7,
            },
          );
        });

        // Mouse parallax: layers drift with the pointer by their depth.
        const layers = gsap.utils.toArray<HTMLElement>("[data-depth]").map((el) => ({
          d: parseFloat(el.dataset.depth ?? "1"),
          x: gsap.quickTo(el, "x", { duration: 0.8, ease: "power3" }),
        }));
        const move = (e: PointerEvent) => {
          const r = scene.current?.getBoundingClientRect();
          if (!r) return;
          const dx = (e.clientX - r.left - r.width / 2) / r.width;
          layers.forEach((l) => l.x(dx * l.d * -30));
        };
        window.addEventListener("pointermove", move);

        // Scroll: the bearing moon rises and turns as you leave the hero.
        gsap.to("[data-moon]", {
          rotation: 180,
          yPercent: -35,
          ease: "none",
          scrollTrigger: { trigger: root.current, start: "top top", end: "bottom top", scrub: 0.5 },
        });
        return () => window.removeEventListener("pointermove", move);
      });
    },
    { scope: root },
  );

  return (
    <section ref={root} className="stars relative overflow-hidden pt-28 pb-16 sm:pt-32">
      <div aria-hidden className="px-grid pointer-events-none absolute inset-0" />
      <div className="relative mx-auto grid max-w-7xl items-center gap-10 px-6 lg:grid-cols-[1.08fr_1fr]">
        <div>
          <p
            data-reveal
            className="pixel inline-flex items-center gap-2 bg-night-3 px-3 py-1.5 text-xs tracking-[0.18em] text-muted uppercase"
          >
            <span className="h-2 w-2 animate-blink bg-red" />
            {t.hero.kicker}
          </p>
          <h1 className="display mt-6 text-[clamp(3rem,7.6vw,6.6rem)] text-cream">
            {[t.hero.line1, t.hero.line2, t.hero.line3].map((l) => (
              <span key={l} className="block overflow-hidden pb-[0.06em]">
                <span data-line className="block">
                  {l}
                </span>
              </span>
            ))}
            <span className="relative mt-2 inline-block">
              <span
                data-accent
                className="pixel glow-orange block text-[0.6em] leading-tight font-bold whitespace-nowrap text-orange"
              >
                {t.hero.accent}
              </span>
              <span
                data-scribble
                aria-hidden
                className="absolute -bottom-2 left-0 h-2 w-full origin-left bg-[repeating-linear-gradient(90deg,var(--color-pink)_0_10px,transparent_10px_14px)]"
              />
            </span>
          </h1>
          <p data-reveal className="mt-8 max-w-xl text-lg text-muted sm:text-xl">
            {t.hero.sub}
          </p>
          <div data-reveal className="mt-9 flex flex-wrap items-center gap-4">
            <ButtonLink href="/demo" size="lg" arrow>
              {t.hero.ctaPrimary}
            </ButtonLink>
            <ButtonLink href="#play" tone="night" size="lg">
              {t.play.kicker}
            </ButtonLink>
          </div>
          <div
            data-reveal
            className="mt-8 inline-flex flex-wrap items-center gap-3 bg-night-2 px-4 py-2.5"
          >
            <span className="text-sm text-muted">{t.hero.stopwatch}</span>
            <span className="code text-2xl text-sun">≤ 10 min</span>
            <HonestyPill basis="target" />
          </div>
        </div>

        {/* The night scene. */}
        <div
          ref={scene}
          className="relative aspect-[1/1.02] w-full max-w-[600px] justify-self-center"
          aria-hidden
        >
          {STARS.map(([x, y], i) => (
            <div
              key={i}
              className="absolute animate-twinkle"
              style={{ left: `${x}%`, top: `${y}%`, animationDelay: `${i * 0.3}s` }}
            >
              <PixelSprite sprite={STAR} className="h-3 w-3" />
            </div>
          ))}
          <div data-depth="0.5" className="absolute top-[2%] left-[18%] w-[66%]">
            <div data-moon>
              <PixelSprite
                sprite={BEARING}
                fps={10}
                className="w-full drop-shadow-[0_0_40px_#ff7a1a88]"
              />
            </div>
          </div>

          {/* Skyline */}
          <div
            data-depth="1.2"
            className="absolute inset-x-0 bottom-[14%] flex items-end justify-center gap-1"
          >
            <div className="relative w-[30%]">
              <div className="absolute -top-[30%] left-[4%] w-[22%] animate-beacon">
                <PixelSprite sprite={BEACON} />
              </div>
              <PixelSprite sprite={FACTORY} fps={2} />
            </div>
            <div className="w-[20%]">
              <PixelSprite sprite={SHOP} />
            </div>
            <div className="relative w-[34%]">
              {[0, 1, 2].map((i) => (
                <div key={i} data-smoke className="absolute -top-[6%] left-[79%] w-[9%]">
                  <PixelSprite sprite={SMOKE} />
                </div>
              ))}
              <PixelSprite sprite={FACTORY} fps={1.5} />
            </div>
          </div>
          {/* Road */}
          <div className="absolute inset-x-0 bottom-[4%] h-[10%] overflow-hidden bg-night-3">
            <div className="absolute inset-x-0 top-1/2 h-1 -translate-y-1/2 bg-[repeating-linear-gradient(90deg,var(--color-sun)_0_14px,transparent_14px_28px)]" />
            <div data-scooter className="absolute bottom-[8%] left-0 w-[17%]">
              <PixelSprite sprite={SCOOTER} fps={8} />
            </div>
          </div>

          <Chip speed={1.6} tone="bg-mint" className="top-[8%] -left-[2%]">
            6205-2RS
          </Chip>
          <Chip speed={-1.2} tone="bg-sky" className="top-[30%] -right-[3%]">
            800 m · ring 1
          </Chip>
          <Chip speed={2.2} tone="bg-pink" className="top-[52%] -left-[5%]">
            ₹420 / pc
          </Chip>
          <Chip speed={-0.8} tone="bg-sun" className="top-[64%] right-[2%]">
            ✓ Have it
          </Chip>
          <Stamp
            tone="mint"
            sub="ring 1 · 800 m"
            rotate={-9}
            delay={1.6}
            className="absolute top-[38%] left-[28%] z-30"
          >
            Matched
          </Stamp>
        </div>
      </div>
    </section>
  );
}
