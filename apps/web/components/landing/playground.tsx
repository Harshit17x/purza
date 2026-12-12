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
import { useEffect, useState } from "react";
import { HonestyPill } from "@/components/ui/honesty-pill";
import { SectionHead } from "@/components/ui/section-head";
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

function ConfidenceBar({ value }: { value: number }) {
  const pct = Math.round(value * 100);
  const color = value >= 0.8 ? "bg-mint" : value >= 0.5 ? "bg-sun" : "bg-pink";
  return (
    <div className="flex items-center gap-3">
      <div
        className="h-2 flex-1 overflow-hidden rounded-full bg-night-3"
        role="meter"
        aria-valuenow={pct}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div
          className={cn("h-full rounded-full transition-all", color)}
          style={{ width: `${pct}%` }}
        />
      </div>
      <span className="code w-12 text-right text-sm text-cream tabular">{pct}%</span>
    </div>
  );
}

export function Playground() {
  const { t } = useLocale();
  const [text, setText] = useState(PRESETS[1]!);
  const [result, setResult] = useState<IntakeResult | null>(null);
  const [answer, setAnswer] = useState<{ choice: string; result: IntakeResult } | null>(null);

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
    <section id="play" className="scroll-mt-20 border-y border-line bg-night-2/50 py-20">
      <div className="mx-auto grid max-w-6xl gap-10 px-5 lg:grid-cols-[0.8fr_1.2fr]">
        <div>
          <SectionHead kicker={t.play.kicker} title={t.play.title} body={t.play.body} />
          <p className="mt-8 text-sm font-semibold text-muted">{t.play.presets}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {PRESETS.map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setText(p)}
                lang={isDeva(p) ? "mr" : undefined}
                aria-pressed={text === p}
                className={cn(
                  "rounded-full border px-3 py-1.5 text-left text-sm transition-colors",
                  text === p
                    ? "border-orange bg-orange/10 text-cream"
                    : "border-line text-muted hover:text-cream",
                )}
              >
                {p}
              </button>
            ))}
          </div>
          <p className="mt-8 flex items-center gap-2 text-sm text-muted">
            <HonestyPill basis="measured" />
            {t.play.honest}
          </p>
        </div>

        <div className="card p-5 sm:p-6">
          <label className="flex items-center gap-3 rounded-xl border border-line bg-night px-4 py-3 focus-within:border-orange">
            <input
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={t.play.placeholder}
              aria-label={t.play.placeholder}
              lang={isDeva(text) ? "mr" : undefined}
              className="w-full bg-transparent text-lg text-cream outline-none placeholder:text-muted/60"
            />
            {text && (
              <button
                type="button"
                onClick={() => setText("")}
                className="text-sm whitespace-nowrap text-muted hover:text-cream"
              >
                {t.play.reset}
              </button>
            )}
          </label>

          <dl className="mt-6 grid grid-cols-2 gap-x-6 gap-y-5 sm:grid-cols-3">
            {rows.map(([k, v]) => (
              <div key={k}>
                <dt className="text-sm text-muted">{k}</dt>
                <dd className={cn("code mt-1 text-lg", v === "—" ? "text-muted/50" : "text-cream")}>
                  {v}
                </dd>
              </div>
            ))}
          </dl>
          <div className="mt-6">
            <p className="mb-2 text-sm text-muted">{t.play.confidence}</p>
            <ConfidenceBar value={shown?.confidence ?? 0} />
          </div>

          <div className="mt-6 rounded-xl bg-night-3/60 p-4" aria-live="polite">
            {!shown || (!parsed?.canonicalPartId && !shown.question) ? (
              <p className="text-muted">{t.play.nothing}</p>
            ) : shown.question ? (
              <div>
                <p className="text-sm font-semibold text-sun">{t.play.asks}</p>
                <p className="mt-1 text-cream">{shown.question.text}</p>
                {shown.question.choices && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {shown.question.choices.map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => void choose(c)}
                        className="rounded-full border border-line bg-night px-3 py-1 text-sm text-cream hover:border-orange"
                      >
                        {c}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  {answer && <p className="text-sm text-muted">{answer.choice}</p>}
                  <p className="text-cream">{part?.label}</p>
                </div>
                {matched && (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-mint/15 px-3 py-1 text-sm font-semibold text-mint">
                    ✓ {t.play.matched}
                  </span>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
