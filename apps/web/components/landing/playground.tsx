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
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { HonestyPill } from "@/components/ui/honesty-pill";
import { cn } from "@/lib/client/cn";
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
const CHIP_COLORS = [
  "bg-sky-soft",
  "bg-pink-soft",
  "bg-lime-soft",
  "bg-orange-soft",
  "bg-violet-soft",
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

/** One readout cell; the value pops in whenever it changes. */
function Cell({ label, value }: { label: string; value: string }) {
  const empty = value === "—";
  return (
    <div className="rounded-2xl border-[1.5px] border-ink bg-paper px-3.5 py-2.5">
      <dt className="font-mono text-[0.68rem] font-semibold tracking-widest text-ink-2 uppercase">
        {label}
      </dt>
      <dd className="mt-0.5 min-h-7 overflow-hidden">
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.span
            key={value}
            initial={{ y: "100%", opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: "-100%", opacity: 0 }}
            transition={{ type: "spring", stiffness: 420, damping: 30 }}
            className={cn(
              "block font-mono text-base font-bold break-words sm:text-lg",
              empty ? "text-ink/30" : "text-ink",
            )}
          >
            {value}
          </motion.span>
        </AnimatePresence>
      </dd>
    </div>
  );
}

function ConfidenceBar({ value, label }: { value: number; label: string }) {
  const pct = Math.round(value * 100);
  const color = value >= 0.8 ? "bg-lime" : value >= 0.5 ? "bg-sky" : "bg-pink";
  return (
    <div>
      <div className="flex items-baseline justify-between">
        <span className="font-mono text-[0.68rem] font-semibold tracking-widest text-ink-2 uppercase">
          {label}
        </span>
        <span className="font-mono text-sm font-bold tabular">{pct}%</span>
      </div>
      <div
        className="mt-1.5 h-5 overflow-hidden rounded-full border-[1.5px] border-ink bg-paper"
        role="meter"
        aria-label={label}
        aria-valuenow={pct}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <motion.div
          className={cn("h-full border-r-2 border-ink", color)}
          initial={false}
          animate={{ width: `${pct}%` }}
          transition={{ type: "spring", stiffness: 160, damping: 22 }}
        />
      </div>
    </div>
  );
}

export function Playground() {
  const { t } = useLocale();
  const reduce = useReducedMotion();
  const [text, setText] = useState(PRESETS[1]!);
  const [result, setResult] = useState<IntakeResult | null>(null);
  const [answer, setAnswer] = useState<{ choice: string; result: IntakeResult } | null>(null);
  const typing = useRef<number | null>(null);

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

  useEffect(() => () => stopTyping(), []);

  function stopTyping() {
    if (typing.current !== null) window.clearInterval(typing.current);
    typing.current = null;
  }

  /** Type a preset into the box a few characters at a time. */
  const play = (preset: string) => {
    stopTyping();
    if (reduce) return setText(preset);
    const chars = [...preset];
    let n = 0;
    typing.current = window.setInterval(() => {
      n = Math.min(chars.length, n + 2);
      setText(chars.slice(0, n).join(""));
      if (n >= chars.length) stopTyping();
    }, 28);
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
    <section id="play" className="relative scroll-mt-24 overflow-hidden bg-paper py-24">
      <div
        aria-hidden
        className="pointer-events-none absolute -top-20 -left-24 h-80 w-80 rounded-full bg-sky/30 blur-3xl"
      />
      <div className="relative mx-auto grid max-w-7xl items-start gap-12 px-6 lg:grid-cols-[0.9fr_1.1fr]">
        <div>
          <p className="font-mono text-sm font-semibold tracking-widest text-violet-deep uppercase">
            {t.play.kicker}
          </p>
          <h2 className="display mt-3 text-[clamp(2.4rem,5.4vw,4.6rem)]">{t.play.title}</h2>
          <p className="mt-6 max-w-lg text-lg text-ink-2">{t.play.body}</p>

          <p className="mt-9 font-mono text-xs font-semibold tracking-widest text-ink-2 uppercase">
            {t.play.presets}
          </p>
          <div className="mt-3 flex flex-wrap gap-2.5">
            {PRESETS.map((p, i) => {
              const on = text === p;
              return (
                <motion.button
                  key={p}
                  type="button"
                  onClick={() => play(p)}
                  lang={isDeva(p) ? "mr" : undefined}
                  aria-pressed={on}
                  whileHover={reduce ? undefined : { y: -3, rotate: i % 2 ? 2 : -2 }}
                  whileTap={reduce ? undefined : { scale: 0.95 }}
                  className={cn(
                    "pop rounded-full px-3.5 py-1.5 text-left text-sm font-medium",
                    on ? "bg-lime" : CHIP_COLORS[i % CHIP_COLORS.length],
                  )}
                >
                  {p}
                </motion.button>
              );
            })}
          </div>

          <div className="mt-9 flex flex-wrap items-center gap-3">
            <HonestyPill basis="measured" />
            <span className="text-sm text-ink-2">{t.play.honest}</span>
          </div>
        </div>

        {/* The console */}
        <motion.div
          initial={reduce ? false : { y: 40, rotate: -2, opacity: 0 }}
          whileInView={{ y: 0, rotate: 1, opacity: 1 }}
          viewport={{ once: true, margin: "-15%" }}
          transition={{ type: "spring", stiffness: 140, damping: 18 }}
          className="pop-lg relative rounded-[2rem] bg-cream"
        >
          <div className="flex items-center gap-2 border-b-2 border-ink px-5 py-3">
            <span className="h-3.5 w-3.5 rounded-full border-[1.5px] border-ink bg-rose" />
            <span className="h-3.5 w-3.5 rounded-full border-[1.5px] border-ink bg-lime" />
            <span className="h-3.5 w-3.5 rounded-full border-[1.5px] border-ink bg-sky" />
            <span className="ml-2 font-mono text-xs font-semibold text-ink-2">purza://parse</span>
          </div>

          <div className="p-5 sm:p-7">
            <label className="flex items-center gap-3 rounded-2xl border-[1.5px] border-ink bg-paper px-4 py-3 focus-within:shadow-[var(--shadow-pop)]">
              <span className="font-mono text-xl font-bold text-violet" aria-hidden>
                ›
              </span>
              <input
                value={text}
                onChange={(e) => {
                  stopTyping();
                  setText(e.target.value);
                }}
                placeholder={t.play.placeholder}
                aria-label={t.play.placeholder}
                lang={isDeva(text) ? "mr" : undefined}
                className="w-full bg-transparent text-lg outline-none placeholder:text-ink/40"
              />
              {text && (
                <button
                  type="button"
                  onClick={() => {
                    stopTyping();
                    setText("");
                  }}
                  className="rounded-full border-[1.5px] border-ink bg-cream px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap hover:bg-pink-soft"
                >
                  {t.play.reset}
                </button>
              )}
            </label>

            <dl className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3">
              {rows.map(([k, v]) => (
                <Cell key={k} label={k} value={v} />
              ))}
            </dl>

            <div className="mt-5">
              <ConfidenceBar value={shown?.confidence ?? 0} label={t.play.confidence} />
            </div>

            {/* Purza's reply */}
            <div
              className="relative mt-6 min-h-[8.5rem] rounded-2xl border-[1.5px] border-ink bg-violet-soft p-4"
              aria-live="polite"
            >
              {!shown || (!parsed?.canonicalPartId && !shown.question) ? (
                <p className="text-ink-2">{t.play.nothing}</p>
              ) : shown.question ? (
                <div>
                  <p className="font-mono text-xs font-semibold tracking-widest text-violet-deep uppercase">
                    {t.play.asks}
                  </p>
                  <p className="mt-1.5 text-lg font-semibold">{shown.question.text}</p>
                  {shown.question.choices && (
                    <div className="mt-3 flex flex-wrap gap-2">
                      {shown.question.choices.map((c) => (
                        <button
                          key={c}
                          type="button"
                          onClick={() => void choose(c)}
                          className="rounded-full border-[1.5px] border-ink bg-cream px-3 py-1 text-sm font-semibold transition-colors hover:bg-lime"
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
                    {answer && <p className="font-mono text-sm text-ink-2">› {answer.choice}</p>}
                    <p className="mt-1 text-lg font-semibold">{part?.label}</p>
                  </div>
                  <AnimatePresence>
                    {matched && (
                      <motion.span
                        key={part?.id}
                        initial={reduce ? false : { scale: 0, rotate: -30 }}
                        animate={{ scale: 1, rotate: -6 }}
                        transition={{ type: "spring", stiffness: 300, damping: 14 }}
                        className="pop inline-flex items-center gap-1.5 rounded-full bg-lime px-4 py-1.5 font-semibold"
                      >
                        ✓ {t.play.matched}
                        {part?.designation && (
                          <span className="font-mono text-xs text-ink-2">{part.designation}</span>
                        )}
                      </motion.span>
                    )}
                  </AnimatePresence>
                </div>
              )}
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
