"use client";

import {
  buildCanonicalMatcher,
  buildCatalog,
  buildNormaliser,
  parseText,
  resolveAnswer,
  type IntakeDeps,
  type IntakeResult,
} from "@purza/core";
import { useEffect, useRef, useState } from "react";
import { SectionHead } from "@/components/motion/section-head";
import { HonestyPill } from "@/components/ui/honesty-pill";
import { Stamp } from "@/components/ui/stamp";
import { cn } from "@/lib/client/cn";
import { gsap, MOTION_OK, PIXEL_CHARS, useGSAP } from "@/lib/client/gsap";
import { useLocale } from "@/lib/client/locale-provider";

/** The real engine, built once in the browser: same rules as the golden-set tests. */
let engine: IntakeDeps | null = null;
function getEngine(): IntakeDeps {
  if (!engine) {
    const catalog = buildCatalog();
    const normaliser = buildNormaliser(catalog);
    engine = { normaliser, canonical: buildCanonicalMatcher(catalog, normaliser) };
  }
  return engine;
}

const PRESETS = [
  "SKF 6205 2rs bearing 2 pcs line band hai Hingna",
  "6205 bearing chahiye",
  "६२०५ 2RS बेअरिंग पाहिजे",
  "oil seal 35x52",
  "62O5 ZZ urgent",
  "Fenner A-38 belt 2 nos",
];

const FAMILY: Record<string, string> = {
  ball_bearing: "Ball bearing",
  roller_bearing: "Roller bearing",
  v_belt: "V-belt",
  timing_belt: "Timing belt",
  oil_seal: "Oil seal",
  o_ring: "O-ring",
  prox_sensor: "Proximity sensor",
  solenoid_valve: "Solenoid valve",
  contactor: "Contactor",
  other: "Part",
};
const AREA: Record<string, string> = {
  hingna: "Hingna MIDC",
  butibori: "Butibori MIDC",
  mihan: "MIHAN",
};

const isDeva = (s: string) => /[ऀ-ॿ]/.test(s);

function formatDims(dims?: Record<string, number>) {
  if (!dims) return "—";
  const parts = Object.entries(dims).map(([k, v]) => (k.endsWith("_in") ? `${v}"` : `${v}`));
  const mm = Object.keys(dims).some((k) => !k.endsWith("_in"));
  return parts.join("×") + (mm ? " mm" : "");
}

/** A readout value that scrambles through pixel glyphs whenever it changes. */
function Val({ value, className }: { value: string; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  useGSAP(
    () => {
      if (!window.matchMedia(MOTION_OK).matches) return;
      gsap.from(ref.current, {
        duration: 0.5,
        scrambleText: { text: value, chars: PIXEL_CHARS, speed: 0.8 },
      });
    },
    { dependencies: [value] },
  );
  // key: React remounts the node on change, so it never fights GSAP over the text.
  return (
    <span key={value} ref={ref} className={cn("code text-lg text-cream sm:text-xl", className)}>
      {value}
    </span>
  );
}

function ConfidenceBar({ value }: { value: number }) {
  const n = Math.round(value * 10);
  const color = value >= 0.8 ? "bg-mint" : value >= 0.5 ? "bg-sun" : "bg-pink";
  return (
    <div className="flex items-center gap-3">
      <div
        className="flex gap-1"
        role="meter"
        aria-valuenow={Math.round(value * 100)}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        {Array.from({ length: 10 }, (_, i) => (
          <span
            key={i}
            className={cn(
              "h-4 w-3 transition-colors duration-300 [transition-timing-function:steps(2)]",
              i < n ? color : "bg-night-4",
            )}
          />
        ))}
      </div>
      <span className="code text-cream tabular">{Math.round(value * 100)}%</span>
    </div>
  );
}

export function Playground() {
  const { t } = useLocale();
  const [text, setText] = useState(PRESETS[1]!);
  const [result, setResult] = useState<IntakeResult | null>(null);
  const [answer, setAnswer] = useState<{ choice: string; result: IntakeResult } | null>(null);
  const typing = useRef<gsap.core.Tween | null>(null);

  useEffect(() => {
    let live = true;
    setAnswer(null);
    const id = window.setTimeout(() => {
      if (!text.trim()) return setResult(null);
      void parseText(text, getEngine()).then((r) => live && setResult(r));
    }, 120);
    return () => {
      live = false;
      window.clearTimeout(id);
    };
  }, [text]);

  /** Type a preset into the box, character by character. */
  const play = (preset: string) => {
    typing.current?.kill();
    if (!window.matchMedia(MOTION_OK).matches) return setText(preset);
    const state = { n: 0 };
    typing.current = gsap.to(state, {
      n: preset.length,
      duration: Math.min(1.4, preset.length * 0.035),
      ease: "none",
      onUpdate: () => setText(preset.slice(0, Math.round(state.n))),
    });
  };

  const choose = async (choice: string) => {
    if (!result?.question) return;
    const r = await resolveAnswer(result.question, choice, text, getEngine());
    setAnswer({ choice, result: r });
  };

  const shown = answer?.result ?? result;
  const parsed = shown?.parsed;
  const matched = !!parsed?.canonicalPartId && !shown?.question;
  const part = parsed?.canonicalPartId
    ? getEngine().normaliser.part(parsed.canonicalPartId)
    : undefined;
  const urgency = shown?.urgency
    ? { line_down: t.play.lineDown, today: t.play.today, this_week: t.play.week }[shown.urgency]
    : "—";

  const rows: [string, string][] = [
    [t.play.part, parsed ? (parsed.designation ?? FAMILY[parsed.family] ?? "—") : "—"],
    [t.play.size, formatDims(parsed?.dims)],
    [t.play.qty, parsed ? `× ${parsed.qty}` : "—"],
    [t.play.brand, parsed?.brandPref ?? (parsed ? t.play.any : "—")],
    [t.play.urgency, urgency],
    [t.play.area, shown?.clusterHint ? (AREA[shown.clusterHint] ?? shown.clusterHint) : "—"],
  ];

  return (
    <section id="play" className="relative scroll-mt-24 overflow-hidden bg-night-2 py-24">
      <div aria-hidden className="px-grid absolute inset-0" />
      <div className="relative mx-auto grid max-w-7xl gap-12 px-6 lg:grid-cols-[0.85fr_1.15fr]">
        <div>
          <SectionHead kicker={t.play.kicker} title={t.play.title} color="text-mint" />
          <p className="mt-6 max-w-lg text-lg text-muted">{t.play.body}</p>
          <p className="pixel mt-8 text-sm tracking-widest text-muted uppercase">
            {t.play.presets}
          </p>
          <div className="mt-3 flex flex-wrap gap-3">
            {PRESETS.map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => play(p)}
                lang={isDeva(p) ? "mr" : undefined}
                className={cn(
                  "px px-sm px-btn px-3 py-1.5 text-left text-sm [--pxc:var(--color-night-4)] [--pxs:var(--color-mint)]",
                  text === p ? "bg-mint text-night" : "bg-night-3 text-cream hover:bg-night-4",
                )}
              >
                {p}
              </button>
            ))}
          </div>
          <div className="mt-8 flex items-center gap-3">
            <HonestyPill basis="measured" />
            <span className="text-sm text-muted">{t.play.honest}</span>
          </div>
        </div>

        {/* The console */}
        <div className="px relative bg-night [--pxc:var(--color-cream)] [--pxs:var(--color-mint)]">
          <div className="flex items-center gap-2 border-b-4 border-night-3 px-4 py-2.5">
            <span className="h-3 w-3 bg-pink" />
            <span className="h-3 w-3 bg-sun" />
            <span className="h-3 w-3 bg-mint" />
            <span className="pixel ml-3 text-sm text-muted">purza://parse</span>
          </div>
          <div className="p-5 sm:p-7">
            <label className="flex items-center gap-3 bg-night-3 px-4 py-3">
              <span className="pixel animate-blink text-xl text-mint" aria-hidden>
                ›
              </span>
              <input
                value={text}
                onChange={(e) => {
                  typing.current?.kill();
                  setText(e.target.value);
                }}
                placeholder={t.play.placeholder}
                aria-label={t.play.placeholder}
                lang={isDeva(text) ? "mr" : undefined}
                className="w-full bg-transparent text-lg text-cream outline-none placeholder:text-muted/60"
              />
              {text && (
                <button
                  type="button"
                  onClick={() => setText("")}
                  className="pixel text-xs text-muted hover:text-pink"
                >
                  {t.play.reset}
                </button>
              )}
            </label>

            <dl className="mt-6 grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-3">
              {rows.map(([k, v]) => (
                <div key={k} className="border-l-4 border-night-4 pl-3">
                  <dt className="pixel text-xs tracking-widest text-muted uppercase">{k}</dt>
                  <dd className="mt-1">
                    <Val value={v} className={v === "—" ? "text-muted/60" : undefined} />
                  </dd>
                </div>
              ))}
            </dl>
            <div className="mt-6">
              <p className="pixel mb-2 text-xs tracking-widest text-muted uppercase">
                {t.play.confidence}
              </p>
              <ConfidenceBar value={shown?.confidence ?? 0} />
            </div>

            {/* Purza's reply */}
            <div className="relative mt-7 min-h-[8.5rem] bg-night-2 p-4" aria-live="polite">
              {!shown || (!parsed?.canonicalPartId && !shown.question) ? (
                <p className="text-muted">{t.play.nothing}</p>
              ) : shown.question ? (
                <div>
                  <p className="pixel text-xs tracking-widest text-sun uppercase">{t.play.asks}</p>
                  <p className="mt-2 text-lg text-cream">{shown.question.text}</p>
                  {shown.question.choices && (
                    <div className="mt-3 flex flex-wrap gap-2">
                      {shown.question.choices.map((c) => (
                        <button
                          key={c}
                          type="button"
                          onClick={() => void choose(c)}
                          className="bg-sun px-3 py-1 text-sm font-semibold text-night hover:bg-orange"
                        >
                          {c}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    {answer && <p className="pixel text-sm text-muted">› {answer.choice}</p>}
                    <p className="mt-1 text-lg text-cream">{part?.label}</p>
                  </div>
                  {matched && (
                    <Stamp key={part?.id} tone="mint" sub={part?.designation} rotate={-6}>
                      {t.play.matched}
                    </Stamp>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
