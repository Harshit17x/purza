"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/client/cn";
import { useLocale } from "@/lib/client/locale-provider";
import type { BearingEngine, LabelId, Pose } from "./engine";

/**
 * One fixed WebGL canvas for the whole landing page. It plays three acts:
 *   opening  — on the first visit of a session the bearing assembles itself over a brown curtain;
 *   story    — inside #story it turns, faces you, then splits into labelled parts as you scroll;
 *   closing  — inside #outro it rolls in over the wordmark and lies down.
 * The bearing is drawn only while #story or #outro is on screen.
 */

const BASE: Pose = {
  x: 0,
  y: 0,
  scale: 1,
  rx: 1.05,
  ry: 0,
  rz: 0,
  explode: 0,
  assemble: 1,
  roll: 0,
  opacity: 1,
};
const KEYS = Object.keys(BASE) as (keyof Pose)[];

const smooth = (t: number) => t * t * (3 - 2 * t);
const clamp01 = (t: number) => Math.min(1, Math.max(0, t));

function mix(a: Pose, b: Pose, t: number): Pose {
  const out = { ...a };
  for (const k of KEYS) out[k] = a[k] + (b[k] - a[k]) * t;
  return out;
}

function track(keys: [number, Partial<Pose>][], p: number): Pose {
  const full = keys.map(([at, pose]) => [at, { ...BASE, ...pose }] as const);
  if (p <= full[0]![0]) return full[0]![1];
  for (let i = 0; i < full.length - 1; i++) {
    const [a, pa] = full[i]!;
    const [b, pb] = full[i + 1]!;
    if (p <= b) return mix(pa, pb, smooth((p - a) / (b - a)));
  }
  return full[full.length - 1]![1];
}

const STORY_WIDE: [number, Partial<Pose>][] = [
  [0, { x: 0.46, y: -0.04, scale: 1.4, rx: 1.0, rz: -0.38 }],
  [0.18, { x: 0.46, y: -0.04, scale: 1.4, rx: 1.15, rz: -0.3 }],
  [0.4, { x: -0.44, y: -0.02, scale: 1.5, rx: 1.5, rz: 0.12 }],
  [0.5, { x: -0.44, y: -0.02, scale: 1.5, rx: 1.48, rz: 0.2 }],
  [0.68, { x: 0.38, y: -0.02, scale: 1.2, rx: 0.55, ry: 0.15, rz: -0.42, explode: 1 }],
  [0.86, { x: 0.38, y: -0.02, scale: 1.2, rx: 0.7, ry: -0.1, rz: -0.36, explode: 1 }],
  [1, { x: 0.55, y: -0.5, scale: 0.7, rx: 1.0, rz: -0.6, explode: 0 }],
];
const STORY_NARROW: [number, Partial<Pose>][] = [
  [0, { x: 0, y: 0.42, scale: 0.8, rx: 1.0, rz: -0.35 }],
  [0.18, { x: 0, y: 0.42, scale: 0.8, rx: 1.15, rz: -0.3 }],
  [0.4, { x: 0, y: 0.4, scale: 0.9, rx: 1.5, rz: 0.12 }],
  [0.5, { x: 0, y: 0.4, scale: 0.9, rx: 1.48, rz: 0.2 }],
  [0.68, { x: 0, y: 0.36, scale: 0.72, rx: 0.55, rz: -0.42, explode: 1 }],
  [0.86, { x: 0, y: 0.36, scale: 0.72, rx: 0.7, rz: -0.36, explode: 1 }],
  [1, { x: 0, y: 0.4, scale: 0.6, rx: 1.0, rz: -0.6, explode: 0 }],
];

/**
 * Rolls in from the right along the line above the wordmark, then turns and lies down.
 * Wide screens keep it in the empty right half, clear of the headline.
 */
function outroPose(q: number, narrow: boolean, aspect: number): Pose {
  const scale = narrow ? 0.5 : 0.72;
  const restX = narrow ? 0.3 : 0.55;
  const floor = narrow ? -0.1 : 0.06;
  const roll = (x: number) => (x * 2.41 * aspect) / scale; // distance / radius
  if (q < 0.5) {
    const x = restX + (1 - smooth(clamp01((q - 0.12) / 0.38))) * (narrow ? 1.6 : 1.1);
    return { ...BASE, x, y: floor, scale, rx: Math.PI / 2, roll: roll(x) };
  }
  return track(
    [
      [0.5, { x: restX, y: floor, scale, rx: Math.PI / 2, roll: roll(restX) }],
      [
        0.72,
        { x: restX, y: floor + 0.03, scale: scale * 1.08, rx: 1.0, rz: -0.25, roll: roll(restX) },
      ],
      [
        1,
        { x: restX, y: floor - 0.08, scale: scale * 1.05, rx: 0.32, rz: -0.08, roll: roll(restX) },
      ],
    ],
    q,
  );
}

const LABELS: LabelId[] = ["outer", "seal", "balls", "cage", "inner"];
const LEFT: Record<LabelId, boolean> = {
  outer: false,
  seal: false,
  balls: false,
  cage: true,
  inner: true,
};
const INTRO_KEY = "purza-intro-seen";
const INTRO_MS = 2600;
const OPEN_MS = 900;

export function BearingStage() {
  const { t } = useLocale();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const labelRefs = useRef<Partial<Record<LabelId, HTMLDivElement | null>>>({});
  const skipRef = useRef<() => void>(() => {});
  const introDecision = useRef<boolean | null>(null);
  const [intro, setIntro] = useState<"off" | "playing" | "opening">("off");
  const [percent, setPercent] = useState(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // Decide once per mount (React may run this effect twice in development).
    if (introDecision.current === null) {
      let play: boolean;
      try {
        play = !reduce && window.scrollY < 40 && !sessionStorage.getItem(INTRO_KEY);
        sessionStorage.setItem(INTRO_KEY, "1");
      } catch {
        play = false; // storage blocked: skip the opening rather than replay it every visit
      }
      introDecision.current = play;
    }
    const playIntro = introDecision.current;
    if (playIntro) setIntro("playing");

    let engine: BearingEngine | null = null;
    let raf = 0;
    let disposed = false;
    let last = performance.now();
    let introStart = -1;
    let lastScroll = window.scrollY;
    let velocity = 0;
    let shown: Pose = { ...BASE };
    let lastPct = -1;
    let opening = false;

    const finishIntro = () => {
      if (introStart < 0) introStart = performance.now();
      const elapsed = performance.now() - introStart;
      if (elapsed < INTRO_MS) introStart -= INTRO_MS - elapsed;
    };
    skipRef.current = finishIntro;

    const size = () => {
      engine?.resize(window.innerWidth, window.innerHeight);
    };

    function frame(now: number) {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!engine || !canvas) return;

      const vh = window.innerHeight;
      const vw = window.innerWidth;
      const narrow = vw < 768;
      const aspect = vw / vh;
      const sy = window.scrollY;
      velocity = velocity * 0.9 + (Math.abs(sy - lastScroll) / Math.max(dt, 0.001)) * 0.1;
      lastScroll = sy;

      const story = document.getElementById("story");
      const outro = document.getElementById("outro");
      const sr = story?.getBoundingClientRect();
      const or = outro?.getBoundingClientRect();
      const inStory = sr && sr.bottom > 0 && sr.top < vh;
      const inOutro = or && or.bottom > 0 && or.top < vh;

      let target: Pose | null = null;
      let attach = 0; // keeps the bearing glued to its stage while the stage scrolls in or out
      if (inStory && sr) {
        const p = clamp01(-sr.top / Math.max(1, sr.height - vh));
        target = track(narrow ? STORY_NARROW : STORY_WIDE, p);
        attach = Math.max(0, vh - sr.bottom);
      } else if (inOutro && or) {
        const q = clamp01((vh - or.top) / Math.max(1, or.height));
        target = outroPose(q, narrow, aspect);
        attach = Math.max(0, vh - or.bottom) - Math.max(0, or.top);
      }

      // Opening act.
      let introT = 1;
      if (introStart >= 0) {
        const el = now - introStart;
        introT = clamp01(el / INTRO_MS);
        const pct = Math.round(introT * 100);
        if (pct !== lastPct) {
          lastPct = pct;
          setPercent(pct);
        }
        if (el >= INTRO_MS && !opening) {
          opening = true;
          setIntro("opening");
        }
        if (el >= INTRO_MS + OPEN_MS) {
          introStart = -1;
          setIntro("off");
        }
      }

      if (!target && introStart < 0) {
        canvas.style.visibility = "hidden";
        for (const id of LABELS) {
          const el = labelRefs.current[id];
          if (el) el.style.opacity = "0";
        }
        return;
      }
      canvas.style.visibility = "visible";
      target ??= { ...BASE };
      target = { ...target, y: target.y + attach / (vh / 2) };

      if (introStart >= 0) {
        const el = now - introStart;
        const introPose: Pose = {
          ...BASE,
          x: 0,
          y: narrow ? 0.12 : 0.06,
          scale: narrow ? 0.85 : 1.25,
          rx: 0.75 + introT * 0.35,
          rz: -0.3,
          assemble: smooth(introT),
        };
        const open = clamp01((el - INTRO_MS) / OPEN_MS);
        shown = mix(introPose, target, smooth(open));
      } else {
        const k = reduce ? 1 : 1 - Math.exp(-dt * 7);
        shown = mix(shown, target, k);
      }

      const spin = reduce ? 0 : dt * (0.9 + Math.min(7, velocity * 0.006));
      engine.render(shown, spin);

      const pts = engine.labels();
      for (const id of LABELS) {
        const el = labelRefs.current[id];
        if (!el) continue;
        const pt = pts[id];
        el.style.opacity = pt.visible && !narrow ? "1" : "0";
        el.style.transform = `translate(${pt.x}px, ${pt.y}px) translate(${LEFT[id] ? "-100%" : "0"}, -50%)`;
      }
    }

    let stopped = false;
    void import("./engine")
      .then(({ createBearingEngine }) => {
        if (disposed) return;
        engine = createBearingEngine(canvas);
        size();
        if (playIntro) introStart = performance.now();
        raf = requestAnimationFrame(frame);
      })
      .catch(() => {
        document.documentElement.dataset.webgl = "off";
        setIntro("off");
      });

    // If the 3D chunk is slow, never hold the curtain for long.
    const guard = window.setTimeout(() => {
      if (!engine && !stopped) setIntro("off");
    }, 4000);

    window.addEventListener("resize", size);
    const onVisibility = () => {
      if (document.hidden) cancelAnimationFrame(raf);
      else if (engine) {
        last = performance.now();
        raf = requestAnimationFrame(frame);
      }
    };
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      stopped = true;
      disposed = true;
      window.clearTimeout(guard);
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", size);
      document.removeEventListener("visibilitychange", onVisibility);
      engine?.dispose();
    };
  }, []);

  return (
    <>
      <canvas
        ref={canvasRef}
        aria-hidden
        className={cn(
          "pointer-events-none fixed inset-0 h-[100lvh] w-screen",
          intro === "off" ? "z-[5]" : "z-[75]",
        )}
      />

      <div aria-hidden className="pointer-events-none fixed inset-0 z-[6]">
        {LABELS.map((id) => (
          <div
            key={id}
            ref={(el) => {
              labelRefs.current[id] = el;
            }}
            className="absolute top-0 left-0 opacity-0 transition-opacity duration-300"
          >
            <div className={cn("flex items-center", LEFT[id] && "flex-row-reverse")}>
              <span className="h-2 w-2 rounded-full border border-ink bg-orange" />
              <span className="h-px w-10 bg-ink" />
              <span className="rounded-full border border-ink bg-cream px-2.5 py-0.5 font-mono text-xs whitespace-nowrap">
                {t.story.label[id]}
              </span>
            </div>
          </div>
        ))}
      </div>

      {intro !== "off" && (
        <div className="fixed inset-0 z-[70]" role="presentation">
          <div
            className={cn(
              "absolute inset-x-0 top-0 h-1/2 bg-brown transition-transform duration-[900ms] ease-[cubic-bezier(0.76,0,0.24,1)]",
              intro === "opening" && "-translate-y-full",
            )}
          />
          <div
            className={cn(
              "absolute inset-x-0 bottom-0 h-1/2 bg-brown transition-transform duration-[900ms] ease-[cubic-bezier(0.76,0,0.24,1)]",
              intro === "opening" && "translate-y-full",
            )}
          />
          <div
            className={cn(
              "absolute inset-0 flex flex-col justify-between p-6 text-cream transition-opacity duration-300 sm:p-10",
              intro === "opening" && "opacity-0",
            )}
          >
            <p className="text-center font-mono text-xs tracking-[0.3em] uppercase">Purza · पुर्ज़ा</p>
            <div className="flex items-end justify-between gap-6">
              <div className="w-48">
                <p className="display text-7xl leading-none tabular">{percent}</p>
                <div className="mt-3 h-px w-full bg-cream/25">
                  <div className="h-px bg-amber" style={{ width: `${percent}%` }} />
                </div>
                <p className="mt-3 font-mono text-xs tracking-widest text-cream/70 uppercase">
                  {t.intro.loading}
                </p>
              </div>
              <button
                type="button"
                onClick={() => skipRef.current()}
                className="rounded-full border border-cream/40 px-4 py-1.5 font-mono text-xs tracking-widest uppercase hover:bg-cream hover:text-brown"
              >
                {t.intro.skip}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
