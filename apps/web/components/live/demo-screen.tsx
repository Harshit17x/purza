"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Pause, Play, RotateCcw, ArrowRight } from "lucide-react";
import { ORGS } from "@/mocks/fixtures/orgs";
import {
  buildHingnaBearing,
  HINGNA_ACCEPT_MS,
  HINGNA_TEXT,
} from "@/mocks/scenarios/hingna-bearing";
import { stateAt } from "@/mocks/scenarios/timeline";
import { useLocale } from "@/lib/client/locale-provider";
import { formatElapsedMs, formatPaise } from "@/lib/client/format";
import { useText } from "@/components/landing/playground";
import { OfferCard, CandidateRow, StatusChip, fill } from "./shared";
import { Recap } from "@/components/recap";
import { Glyph } from "@/components/brand/graphics";
import { Radar } from "./radar";

const { full } = buildHingnaBearing();
const end = full.at(-1)!.atMs;
// The search takes five scenario minutes. The last segment compresses 25 minutes of travel.
export const replayMinutes = (time: number) =>
  time < HINGNA_ACCEPT_MS
    ? (5 * time) / HINGNA_ACCEPT_MS
    : 5 + (25 * (time - HINGNA_ACCEPT_MS)) / (end - HINGNA_ACCEPT_MS);

export function DemoScreen() {
  const { t } = useLocale(),
    l = useText(),
    d = t.demo;
  const [time, seek] = useState(0),
    [playing, set] = useState(false),
    [speed, rate] = useState(1),
    [tab, switchTab] = useState(0);
  const done = time >= end;
  useEffect(() => {
    if (!playing || done) return;
    let start = performance.now();
    const timer = setInterval(() => {
      const now = performance.now(),
        dt = now - start;
      start = now;
      seek((t) => Math.min(end, t + dt * speed));
    }, 100);
    return () => clearInterval(timer);
  }, [playing, speed, done]);
  const { request, candidates, offers, fulfilment } = stateAt(full, time);
  const asked = candidates.filter((c) => c.pingedAt),
    best = offers.find((o) => o.partTier === "exact"),
    accepted = offers.find((o) => o.status === "accepted");
  const mins = replayMinutes(time);
  const messages = [
    HINGNA_TEXT,
    time >= 1500 && fill(d.botGot, { part: "SKF 6205-2RS", qty: 2 }),
    asked.length > 0 && fill(d.botAsked, { n: asked.length }),
    best &&
      fill(d.botOffer, {
        label: best.partLabel,
        price: formatPaise(best.pricePaise!),
        eta: best.etaMin,
      }),
    accepted && fill(d.botAccepted, { name: accepted.orgRevealed?.name ?? "" }),
    done && d.botDelivered,
  ].filter(Boolean);
  return (
    <div className="wrap replay">
      <div className="eyebrow">
        {l("Simulated replay · Hingna", "डेमो रीप्ले · हिंगना", "डेमो रिप्ले · हिंगणा")} ·{" "}
        {Math.ceil(end / 1000)} s
      </div>
      <div className="work-head">
        <h1 className="display">
          {d.title}
          <Glyph kind={0} />
        </h1>
        <Link className="text-link" href="/supplier">
          {l("Try both roles", "दोनों भूमिकाएँ आज़माएँ", "दोन्ही भूमिका वापरा")} →
        </Link>
      </div>
      <p className="mt-3 text-ink-2">
        {l(
          "The buyer automatically selects the exact SKF offer at 00:55. All quotes and rider movements are simulated.",
          "00:55 पर SKF का सही प्रस्ताव अपने आप चुना जाएगा। सभी भाव और डिलीवरी काल्पनिक हैं।",
          "00:55 ला अचूक SKF प्रस्ताव निवडला जाईल. सर्व दर आणि प्रवास काल्पनिक आहेत.",
        )}
      </p>
      <div className="player">
        <div className="player-row">
          <button
            className="action mint"
            onClick={() => {
              if (done) {
                seek(0);
                switchTab(0);
              }
              set(done || !playing);
            }}
          >
            {playing && !done ? <Pause size={16} /> : <Play size={16} />}
            {done ? d.again : playing ? l("Pause", "रोकें", "थांबा") : d.play}
          </button>
          <button
            aria-label={d.reset}
            onClick={() => {
              set(false);
              seek(0);
              switchTab(0);
            }}
          >
            <RotateCcw size={18} />
          </button>
          <input
            type="range"
            aria-label="Replay position"
            min={0}
            max={end}
            step="any"
            value={time}
            onChange={(e) => seek(+e.target.value)}
          />
          <span>
            {formatElapsedMs(time)} / {formatElapsedMs(end)}
          </span>
          <select
            aria-label="Playback speed"
            value={speed}
            onChange={(e) => rate(Number(e.target.value))}
          >
            {[1, 2, 4, 8].map((n) => (
              <option value={n} key={n}>
                {n}×
              </option>
            ))}
          </select>
        </div>
        <div className="player-stats">
          <span aria-live="polite">{t.live.status[request.status]}</span>
          <span>
            {d.steps.s3} · {asked.length}
          </span>
          <span>
            {l("Scenario", "डेमो", "डेमो")} · {Math.floor(mins)} min
          </span>
          <span>
            {d.cost} · {formatPaise(Math.round((40000 * mins) / 60) * 100)}
          </span>
        </div>
        <div className="mobile-tabs">
          {[d.steps.s1, t.geo.map, d.offersTitle + " · " + offers.length].map((label, i) => (
            <button aria-pressed={tab === i} onClick={() => switchTab(i)} key={i}>
              {label}
            </button>
          ))}
        </div>
      </div>
      {done && (
        <>
          <Recap qty={2} mark="SKF 6205-2RS" total={84000} elapsed={1800000} simulated />
          <div className="notice flex items-center justify-between gap-4 flex-wrap">
            <strong>{d.doneTitle} · 2 × ₹420 = ₹840 · 30 min</strong>
            <Link href="/buyer" className="text-link">
              {t.nav.cta} <ArrowRight className="inline" size={17} />
            </Link>
          </div>
        </>
      )}
      <div className="demo-panels">
        <section className="panel" data-current={tab === 0}>
          <h3>Telegram</h3>
          <small>{d.phoneSub}</small>
          {messages.map((msg, i) => (
            <div key={i} className="bubble">
              {msg}
            </div>
          ))}
          {!time && <p className="mt-6">{d.idleBody}</p>}
        </section>
        <section className="panel" data-current={tab === 1}>
          <h3>{t.live.mapTitle}</h3>
          <div className="replay-map">
            <Radar
              request={request}
              candidates={asked}
              offers={offers}
              fulfilment={fulfilment}
              orgs={ORGS}
              replay
            />
          </div>
          <details>
            <summary>
              {d.steps.s3} · {asked.length}
            </summary>
            <ul className="space-y-3 mt-3">
              {asked.map((c) => (
                <CandidateRow key={c.orgId} c={c} />
              ))}
            </ul>
          </details>
        </section>
        <section className="panel" data-current={tab === 2}>
          <div className="work-head">
            <h3>
              {d.offersTitle} · {offers.length}
            </h3>
            <StatusChip status={request.status} />
          </div>
          <div className="stack mt-4">
            {!offers.length && <p>{d.noOffers}</p>}
            {offers.map((o) => (
              <div key={o.id}>
                <OfferCard offer={o} best={o.id === best?.id} />
                {o.partTier !== "exact" && (
                  <small>
                    {l(
                      "Review variant and condition · excluded from automatic selection",
                      "प्रकार और स्थिति जाँचें · स्वतः नहीं चुना जाएगा",
                      "प्रकार व स्थिती तपासा · आपोआप निवड होणार नाही",
                    )}
                  </small>
                )}
              </div>
            ))}
          </div>
        </section>
      </div>
      <p className="text-sm mt-5 text-muted">{d.note} · ₹40,000 / h</p>
    </div>
  );
}
