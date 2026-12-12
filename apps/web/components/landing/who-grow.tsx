"use client";

import { useMemo, useRef, useState } from "react";
import { SectionHead } from "@/components/motion/section-head";
import { PixelSprite } from "@/components/pixel/pixel-sprite";
import { BEACON, FACTORY, SHOP, type Sprite } from "@/components/pixel/sprites";
import { cn } from "@/lib/client/cn";
import { gsap, MOTION_OK, useGSAP } from "@/lib/client/gsap";
import { useLocale } from "@/lib/client/locale-provider";

const PERSONAS: { sprite: Sprite; fps: number; accent: string; k: 1 | 2 | 3; beacon?: boolean }[] =
  [
    { sprite: BEACON, fps: 0, accent: "var(--color-pink)", k: 1, beacon: true },
    { sprite: SHOP, fps: 0, accent: "var(--color-sun)", k: 2 },
    { sprite: FACTORY, fps: 2, accent: "var(--color-mint)", k: 3 },
  ];

export function Who() {
  const { t } = useLocale();
  const root = useRef<HTMLElement>(null);
  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(`${MOTION_OK} and (pointer: fine)`, () => {
        const cards = gsap.utils.toArray<HTMLElement>("[data-tilt]");
        const offs = cards.map((card) => {
          const rx = gsap.quickTo(card, "rotationX", { duration: 0.5, ease: "power3" });
          const ry = gsap.quickTo(card, "rotationY", { duration: 0.5, ease: "power3" });
          const move = (e: PointerEvent) => {
            const r = card.getBoundingClientRect();
            ry(((e.clientX - r.left) / r.width - 0.5) * 22);
            rx(((e.clientY - r.top) / r.height - 0.5) * -22);
          };
          const leave = () => {
            rx(0);
            ry(0);
          };
          card.addEventListener("pointermove", move);
          card.addEventListener("pointerleave", leave);
          return () => {
            card.removeEventListener("pointermove", move);
            card.removeEventListener("pointerleave", leave);
          };
        });
        return () => offs.forEach((f) => f());
      });
    },
    { scope: root },
  );
  return (
    <section ref={root} className="relative bg-night-2 py-24">
      <div className="mx-auto max-w-7xl px-6">
        <SectionHead kicker={t.who.kicker} title={t.who.title} color="text-sun" />
        <div className="mt-14 grid gap-10 [perspective:1000px] md:grid-cols-3">
          {PERSONAS.map((p) => (
            <article
              key={p.k}
              data-tilt
              data-pop
              className="px bg-night-3 p-8 [transform-style:preserve-3d]"
              style={{ ["--pxs" as string]: p.accent }}
            >
              <div
                className={cn(
                  "h-20 w-24 [transform:translateZ(40px)]",
                  p.beacon && "animate-beacon",
                )}
              >
                <PixelSprite sprite={p.sprite} fps={p.fps} className="h-full w-auto" />
              </div>
              <h3 className="display mt-6 text-3xl text-cream [transform:translateZ(24px)]">
                {t.who[`p${p.k}t` as const]}
              </h3>
              <p className="mt-3 text-lg text-muted">{t.who[`p${p.k}b` as const]}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ---------- Night map: schematic, pixel roads drawn with Bresenham lines ---------- */

const W = 48;
const H = 30;
const NAGPUR = { x: 27, y: 11 };
const CLUSTERS = [
  { id: "hingna", label: "Hingna MIDC", x: 11, y: 14, phase: 1 },
  { id: "mihan", label: "MIHAN", x: 23, y: 19, phase: 2 },
  { id: "butibori", label: "Butibori MIDC", x: 30, y: 26, phase: 2 },
  { id: "kalmeshwar", label: "Kalmeshwar", x: 7, y: 4, phase: 3 },
  { id: "kamptee", label: "Kamptee road", x: 41, y: 6, phase: 3 },
] as const;
const PHASE_COLOR = ["", "#ff7a1a", "#ff2e93", "#2dffb3"] as const;

function line(x0: number, y0: number, x1: number, y1: number) {
  const pts: [number, number][] = [];
  const dx = Math.abs(x1 - x0);
  const dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;
  for (;;) {
    pts.push([x0, y0]);
    if (x0 === x1 && y0 === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) {
      err += dy;
      x0 += sx;
    }
    if (e2 <= dx) {
      err += dx;
      y0 += sy;
    }
  }
  return pts;
}

export function Grow() {
  const { t } = useLocale();
  const root = useRef<HTMLElement>(null);
  const [phase, setPhase] = useState(1);
  const [focus, setFocus] = useState<string | null>("hingna");
  const phases = [t.grow.phase1, t.grow.phase2, t.grow.phase3];
  const roads = useMemo(
    () => CLUSTERS.map((c) => ({ ...c, cells: line(NAGPUR.x, NAGPUR.y, c.x, c.y).slice(2, -1) })),
    [],
  );

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(MOTION_OK, () => {
        gsap.from(`[data-road][data-on="1"] rect`, {
          autoAlpha: 0,
          duration: 0.05,
          stagger: 0.025,
          ease: "steps(1)",
        });
        gsap.from(`[data-node][data-on="1"]`, {
          scale: 0,
          transformOrigin: "50% 50%",
          duration: 0.35,
          ease: "steps(4)",
          stagger: 0.1,
          delay: 0.3,
        });
      });
    },
    { scope: root, dependencies: [phase], revertOnUpdate: true },
  );

  const active = CLUSTERS.find((c) => c.id === focus);
  return (
    <section ref={root} className="relative overflow-hidden bg-night py-24">
      <div className="mx-auto grid max-w-7xl items-center gap-12 px-6 lg:grid-cols-[1fr_1.25fr]">
        <div>
          <SectionHead kicker={t.grow.kicker} title={t.grow.title} color="text-orange" />
          <ol className="mt-10 space-y-3">
            {phases.map((p, i) => (
              <li key={p}>
                <button
                  type="button"
                  onClick={() => setPhase(i + 1)}
                  aria-pressed={phase === i + 1}
                  className={cn(
                    "pixel flex w-full items-center gap-4 px-4 py-3 text-left text-lg transition-colors [transition-timing-function:steps(2)]",
                    phase === i + 1 ? "bg-night-3 text-cream" : "text-muted hover:bg-night-2",
                  )}
                >
                  <span
                    className="grid h-9 w-9 shrink-0 place-items-center font-bold text-ink"
                    style={{ background: PHASE_COLOR[i + 1] }}
                  >
                    {i + 1}
                  </span>
                  {p}
                </button>
              </li>
            ))}
          </ol>
          <p className="pixel mt-6 text-sm text-muted">{t.grow.tap}</p>
        </div>

        <div data-pop className="px relative bg-night-2 p-3 [--pxs:var(--color-orange)]">
          <svg
            viewBox={`0 0 ${W} ${H}`}
            className="sprite w-full"
            role="img"
            aria-label="Schematic of Nagpur's industrial clusters, not to scale"
          >
            {Array.from({ length: 60 }, (_, i) => (
              <rect
                key={i}
                x={(i * 37) % W}
                y={(i * 23) % H}
                width={1}
                height={1}
                className="fill-cream"
                opacity={0.08 + (i % 3) * 0.05}
              />
            ))}
            {roads.map((r) => {
              const on = r.phase <= phase;
              return (
                <g key={`${r.id}-${phase}`} data-road data-on={on ? "1" : "0"}>
                  {r.cells.map(([x, y], i) => (
                    <rect
                      key={i}
                      x={x}
                      y={y}
                      width={1}
                      height={1}
                      fill={on ? PHASE_COLOR[r.phase] : "#30257a"}
                      opacity={on ? (i % 2 ? 0.95 : 0.6) : 0.7}
                    />
                  ))}
                </g>
              );
            })}
            <rect x={NAGPUR.x - 2} y={NAGPUR.y - 2} width={5} height={5} className="fill-cream" />
            <rect x={NAGPUR.x - 1} y={NAGPUR.y - 1} width={3} height={3} fill="#ffd60a" />
            {CLUSTERS.map((c) => {
              const on = c.phase <= phase;
              const col = on ? PHASE_COLOR[c.phase] : "#30257a";
              return (
                <g
                  key={`${c.id}-${phase}`}
                  data-node
                  data-on={on ? "1" : "0"}
                  role="button"
                  tabIndex={0}
                  aria-label={c.label}
                  onClick={() => setFocus(c.id)}
                  onMouseEnter={() => setFocus(c.id)}
                  onKeyDown={(e) => e.key === "Enter" && setFocus(c.id)}
                  className="cursor-pointer outline-none"
                  style={{ filter: on ? `drop-shadow(0 0 2px ${col})` : undefined }}
                >
                  <rect x={c.x - 1} y={c.y - 1} width={3} height={3} fill={col} />
                  {focus === c.id && (
                    <rect
                      x={c.x - 2.5}
                      y={c.y - 2.5}
                      width={6}
                      height={6}
                      fill="none"
                      className="stroke-cream"
                      strokeWidth={0.5}
                      strokeDasharray="1 1"
                    />
                  )}
                </g>
              );
            })}
          </svg>
          {/* Labels as HTML for crisp text */}
          <span
            className="pixel pointer-events-none absolute text-xs text-sun"
            style={{
              left: `${((NAGPUR.x + 3) / W) * 100}%`,
              top: `${((NAGPUR.y - 3) / H) * 100}%`,
            }}
          >
            NAGPUR
          </span>
          {CLUSTERS.map((c) => (
            <span
              key={c.id}
              className={cn(
                "pixel pointer-events-none absolute -translate-x-1/2 text-xs whitespace-nowrap",
                c.phase <= phase ? "text-cream" : "text-muted/50",
              )}
              style={{
                left: `${((c.x + 0.5) / W) * 100}%`,
                top: `${((c.y > 22 ? c.y - 5 : c.y + 3.6) / H) * 100}%`,
              }}
            >
              {c.label}
            </span>
          ))}
          {active && (
            <div className="pixel absolute top-4 left-4 bg-night/90 px-3 py-2 text-sm">
              <p className="text-cream">{active.label}</p>
              <p style={{ color: PHASE_COLOR[active.phase] }}>
                {active.phase} · {phases[active.phase - 1]}
              </p>
            </div>
          )}
          <p className="pixel absolute right-4 bottom-3 text-[0.65rem] text-muted">
            SCHEMATIC · NOT TO SCALE
          </p>
        </div>
      </div>
    </section>
  );
}
