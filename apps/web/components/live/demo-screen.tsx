"use client";

import type { Offer, RequestState } from "@purza/shared";
import { useQueryClient } from "@tanstack/react-query";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { HonestyPill } from "@/components/ui/honesty-pill";
import { Button } from "@/components/ui/button";
import { acceptOffer, runSimScenario } from "@/lib/client/api";
import { cn } from "@/lib/client/cn";
import { formatElapsedMs, formatPaise } from "@/lib/client/format";
import { useLocale } from "@/lib/client/locale-provider";
import { MocksGate } from "@/lib/client/mock-provider";
import { useRequestStream } from "@/lib/client/use-request-stream";
import { Radar } from "./radar";
import { OfferCard, StatusChip, fill, useNow, useOrgs } from "./shared";

const SCRIPT = "SKF 6205 2rs bearing 2 pcs line band hai Hingna";
const USE_MOCKS = process.env.NEXT_PUBLIC_USE_MOCKS === "1";

export function DemoScreen() {
  return (
    <MocksGate>
      <Demo />
    </MocksGate>
  );
}

function Demo() {
  const { t } = useLocale();
  const queryClient = useQueryClient();
  const [requestId, setRequestId] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);
  const [failed, setFailed] = useState(false);
  const [accepting, setAccepting] = useState<string | null>(null);
  const bar = useRef<HTMLDivElement>(null);
  const reduceMotion = useReducedMotion();
  const stream = useRequestStream(requestId);
  const { request, candidates, offers, fulfilment } = stream;
  const orgs = useOrgs();

  // Times we only learn on this screen: when the first offer landed and when the part arrived.
  const [firstOfferAt, setFirstOfferAt] = useState<number | null>(null);
  const [doneAt, setDoneAt] = useState<number | null>(null);
  const done = request?.status === "done" || fulfilment?.status === "delivered";
  useEffect(() => {
    if (offers.length > 0 && firstOfferAt === null) setFirstOfferAt(Date.now());
  }, [offers.length, firstOfferAt]);
  useEffect(() => {
    if (done && doneAt === null) setDoneAt(Date.now());
  }, [done, doneAt]);

  const startedAt = request ? Date.parse(request.createdAt) : null;
  const now = useNow(250, Boolean(request) && !done);
  const elapsed = startedAt ? Math.max(0, (doneAt ?? now) - startedAt) : 0;
  // Whole rupees: paise flicker is noise on a projector.
  const costPaise = request
    ? Math.round(((request.downtimeCostPerHrPaise ?? 0) * elapsed) / 360_000_000) * 100
    : 0;

  async function play() {
    setStarting(true);
    setFailed(false);
    try {
      if (USE_MOCKS) {
        const { mockStream } = await import("@/mocks/stream");
        mockStream.reset();
      }
      queryClient.removeQueries({ queryKey: ["request"] });
      setFirstOfferAt(null);
      setDoneAt(null);
      const run = await runSimScenario("hingna-bearing", 1);
      setRequestId(run.requestId);
      // Bring the clock and the stage into view together (fits a 1366×768 projector).
      bar.current?.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
    } catch {
      setFailed(true);
    } finally {
      setStarting(false);
    }
  }

  async function reset() {
    if (USE_MOCKS) {
      const { mockStream } = await import("@/mocks/stream");
      mockStream.reset();
    }
    queryClient.removeQueries({ queryKey: ["request"] });
    setRequestId(null);
    setFirstOfferAt(null);
    setDoneAt(null);
    setFailed(false);
  }

  async function accept(offer: Offer) {
    setAccepting(offer.id);
    try {
      const next = await acceptOffer(offer.id, "rider");
      queryClient.setQueryData<RequestState>(["request", offer.requestId], next);
    } catch {
      // The scripted run may have accepted it a moment earlier; the stream catches us up.
    } finally {
      setAccepting(null);
    }
  }

  const bestId = useMemo(() => {
    const open = offers.filter((o) => o.status === "open");
    return open.length ? open.reduce((a, b) => (b.score > a.score ? b : a)).id : null;
  }, [offers]);

  const step = !request
    ? 0
    : done
      ? 5
      : offers.length
        ? 4
        : candidates.length
          ? 3
          : request.parsed
            ? 2
            : 1;
  const steps = [
    t.demo.steps.s1,
    t.demo.steps.s2,
    t.demo.steps.s3,
    t.demo.steps.s4,
    t.demo.steps.s5,
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6">
      {/* header */}
      <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-3">
        <div>
          <p className="font-mono text-sm font-semibold tracking-widest text-violet-deep uppercase">
            {t.demo.kicker}
          </p>
          <h1 className="display mt-2 text-[clamp(2.1rem,4vw,3.4rem)]">{t.demo.title}</h1>
        </div>
        <p className="max-w-md text-ink-2">{t.demo.body}</p>
      </div>

      {/* control bar: clock, cost, progress, buttons */}
      <div
        ref={bar}
        className="pop-lg mt-6 grid scroll-mt-24 items-center gap-x-8 gap-y-4 rounded-[1.75rem] bg-cream p-4 sm:p-5 lg:grid-cols-[auto_1fr_auto]"
      >
        <div className="flex flex-wrap gap-x-7 gap-y-3">
          <Stat label={t.demo.stopwatch} value={formatElapsedMs(elapsed)} big />
          <Stat label={t.demo.cost} value={formatPaise(costPaise)} tone="text-rose" />
          <Stat
            label={t.demo.firstOffer}
            value={firstOfferAt && startedAt ? formatElapsedMs(firstOfferAt - startedAt) : "—"}
          />
        </div>

        <ol className="grid grid-cols-5 gap-1.5 sm:gap-2" aria-label={t.demo.kicker}>
          {steps.map((label, i) => {
            const n = i + 1;
            const state = n <= step ? "done" : n === step + 1 && request ? "now" : "todo";
            return (
              <li
                key={label}
                className="min-w-0"
                aria-current={state === "now" ? "step" : undefined}
              >
                <div
                  className={cn(
                    "h-2.5 rounded-full border-[1.5px] border-ink transition-colors duration-500",
                    state === "done"
                      ? "bg-lime"
                      : state === "now"
                        ? "animate-pulse bg-orange"
                        : "bg-paper",
                  )}
                />
                <p
                  className={cn(
                    "mt-1.5 text-[0.68rem] leading-tight sm:text-xs lg:truncate",
                    state === "todo" ? "text-muted" : "font-semibold",
                  )}
                  title={label}
                >
                  {label}
                </p>
              </li>
            );
          })}
        </ol>

        <div className="flex items-center gap-2">
          <Button tone="orange" onClick={play} disabled={starting}>
            {request ? t.demo.again : t.demo.play}
            <span aria-hidden>▶</span>
          </Button>
          {request && (
            <Button tone="paper" onClick={reset}>
              {t.demo.reset}
            </Button>
          )}
        </div>
      </div>

      {failed && (
        <p
          role="alert"
          className="mt-6 rounded-2xl border-[1.5px] border-ink bg-rose-soft px-4 py-3"
        >
          {t.demo.error}
        </p>
      )}

      {/* stage */}
      <div className="mt-5 grid grid-cols-1 gap-5 lg:h-[clamp(30rem,calc(100dvh-14.5rem),38rem)] lg:grid-cols-[19rem_minmax(0,1fr)_minmax(0,1fr)] xl:grid-cols-[21rem_minmax(0,1fr)_minmax(0,1fr)]">
        <Phone state={stream.state} onSend={play} starting={starting} />

        <section className="pop-lg flex h-[30rem] flex-col rounded-[1.75rem] bg-cream p-4 sm:p-5 lg:h-auto lg:min-h-0">
          <div className="mb-2 flex items-center justify-between gap-2">
            <h2 className="font-semibold">{t.live.mapTitle}</h2>
            {request && <StatusChip status={request.status} />}
          </div>
          <div className="min-h-0 flex-1">
            <Radar
              request={request}
              candidates={candidates}
              offers={offers}
              fulfilment={fulfilment}
              orgs={orgs}
            />
          </div>
        </section>

        <section className="pop-lg flex min-h-[24rem] flex-col rounded-[1.75rem] bg-paper-2 p-4 sm:p-5 lg:min-h-0">
          <div className="mb-3 flex items-baseline justify-between gap-2">
            <h2 className="font-semibold">{t.demo.offersTitle}</h2>
            {offers.length > 0 && (
              <span className="font-mono text-sm text-ink-2 tabular">{offers.length}</span>
            )}
          </div>

          {done && doneAt && startedAt ? (
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className="pop mb-4 rounded-2xl bg-lime p-4"
            >
              <p className="display text-2xl">✓ {t.demo.doneTitle}</p>
              <p className="mt-1 text-sm">
                {fill(t.demo.doneBody, { time: formatElapsedMs(doneAt - startedAt) })}
              </p>
            </motion.div>
          ) : (
            offers.some((o) => o.status === "open") && (
              <p className="mb-3 text-sm text-ink-2">{t.demo.acceptHint}</p>
            )
          )}

          {!request ? (
            <Empty title={t.demo.idleTitle} body={t.demo.idleBody} />
          ) : offers.length === 0 ? (
            <Empty body={t.demo.noOffers} searching />
          ) : (
            <div className="-mr-2 max-h-[34rem] min-h-0 flex-1 space-y-3 overflow-y-auto pr-2 lg:max-h-none">
              <AnimatePresence initial={false}>
                {[...offers]
                  .sort((a, b) => rank(a) - rank(b) || b.score - a.score)
                  .map((o) => (
                    <OfferCard
                      key={o.id}
                      offer={o}
                      best={o.id === bestId}
                      busy={accepting !== null}
                      onAccept={request.status === "offers" ? () => accept(o) : undefined}
                    />
                  ))}
              </AnimatePresence>
            </div>
          )}
        </section>
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-3 pb-4">
        <HonestyPill basis="simulated" />
        <span className="text-sm text-ink-2">{t.demo.note}</span>
      </div>
    </div>
  );
}

/** Accepted first, open next, released last. */
const rank = (o: Offer) => (o.status === "accepted" ? 0 : o.status === "open" ? 1 : 2);

function Stat({
  label,
  value,
  big = false,
  tone,
}: {
  label: string;
  value: string;
  big?: boolean;
  tone?: string;
}) {
  return (
    <div>
      <p className="font-mono text-[0.68rem] font-semibold tracking-widest text-ink-2 uppercase">
        {label}
      </p>
      <p
        className={cn(
          "font-mono font-bold tabular",
          big ? "text-3xl sm:text-4xl" : "text-xl sm:text-2xl",
          tone,
        )}
        aria-live={big ? undefined : "polite"}
      >
        {value}
      </p>
    </div>
  );
}

function Empty({
  title,
  body,
  searching = false,
}: {
  title?: string;
  body: string;
  searching?: boolean;
}) {
  return (
    <div className="grid flex-1 place-items-center rounded-2xl border-2 border-dashed border-ink/40 p-6 text-center">
      <div>
        {searching && (
          <span className="mx-auto mb-3 block h-8 w-8 animate-spin rounded-full border-[1.5px] border-ink border-t-transparent" />
        )}
        {title && <p className="display text-2xl">{title}</p>}
        <p className="mt-1 text-sm text-ink-2">{body}</p>
      </div>
    </div>
  );
}

interface ChatLine {
  id: string;
  from: "me" | "bot";
  text: string;
}

/** The buyer's WhatsApp view of the same request. */
function Phone({
  state,
  onSend,
  starting,
}: {
  state: RequestState | null;
  onSend: () => void;
  starting: boolean;
}) {
  const { t } = useLocale();
  const reduce = useReducedMotion();
  const scroller = useRef<HTMLDivElement>(null);

  const lines = useMemo<ChatLine[]>(() => {
    if (!state) return [];
    const { request, candidates, offers, fulfilment } = state;
    const out: ChatLine[] = [{ id: "me", from: "me", text: request.raw.text ?? SCRIPT }];
    if (request.parsed) {
      out.push({
        id: "got",
        from: "bot",
        text: fill(t.demo.botGot, {
          part: request.parsed.designation ?? request.parsed.family,
          qty: request.parsed.qty,
        }),
      });
    }
    if (candidates.length) {
      out.push({ id: "asked", from: "bot", text: fill(t.demo.botAsked, { n: candidates.length }) });
    }
    for (const o of offers) {
      out.push({
        id: `o-${o.id}`,
        from: "bot",
        text: fill(t.demo.botOffer, {
          label: o.partLabel,
          price: o.pricePaise !== undefined ? formatPaise(o.pricePaise) : t.live.priceOnAsk,
          eta: o.etaMin,
        }),
      });
    }
    const chosen = offers.find((o) => o.status === "accepted");
    if (chosen) {
      out.push({
        id: "acc",
        from: "bot",
        text: fill(t.demo.botAccepted, {
          name: chosen.orgRevealed?.name ?? t.live.orgType[chosen.orgMasked.type],
        }),
      });
    }
    if (fulfilment && fulfilment.status !== "delivered" && fulfilment.track?.length) {
      out.push({ id: "eta", from: "bot", text: fill(t.demo.botEta, { eta: fulfilment.etaMin }) });
    }
    if (fulfilment?.status === "delivered" || request.status === "done") {
      out.push({ id: "del", from: "bot", text: t.demo.botDelivered });
    }
    return out;
  }, [state, t]);

  const typing = state?.request.status === "parsing";

  useLayoutEffect(() => {
    const el = scroller.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: reduce ? "auto" : "smooth" });
  }, [lines.length, typing, reduce]);

  return (
    <section
      aria-label={t.demo.phoneTitle}
      className="mx-auto flex h-[34rem] w-full max-w-[22rem] flex-col overflow-hidden rounded-[2.5rem] border-[1.5px] border-ink bg-ink p-2 shadow-[var(--shadow-pop)] lg:h-full"
    >
      <div className="flex flex-1 flex-col overflow-hidden rounded-[2rem] bg-paper">
        <header className="flex items-center gap-3 border-b-2 border-ink bg-teal px-4 py-3">
          <span className="grid h-9 w-9 place-items-center rounded-full border-[1.5px] border-ink bg-lime font-bold">
            P
          </span>
          <div className="min-w-0">
            <p className="leading-tight font-semibold">{t.demo.phoneTitle}</p>
            <p className="truncate text-xs text-ink/75">
              {typing ? t.demo.typing : t.demo.phoneSub}
            </p>
          </div>
        </header>

        <div ref={scroller} className="dot-grid flex-1 space-y-2 overflow-y-auto p-3">
          <AnimatePresence initial={false}>
            {lines.map((l) => (
              <motion.div
                key={l.id}
                layout="position"
                initial={reduce ? false : { opacity: 0, y: 10, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                className={cn(
                  "max-w-[85%] rounded-2xl border-[1.5px] border-ink px-3 py-2 text-sm",
                  l.from === "me"
                    ? "ml-auto rounded-br-md bg-lime-soft"
                    : "mr-auto rounded-bl-md bg-cream",
                )}
              >
                {l.text}
              </motion.div>
            ))}
            {typing && (
              <motion.div
                key="typing"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="mr-auto flex w-16 justify-center gap-1 rounded-2xl rounded-bl-md border-[1.5px] border-ink bg-cream px-3 py-3"
                aria-label={t.demo.typing}
              >
                {[0, 1, 2].map((i) => (
                  <span
                    key={i}
                    className="h-1.5 w-1.5 animate-bounce rounded-full bg-ink"
                    style={{ animationDelay: `${i * 120}ms` }}
                  />
                ))}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <footer className="flex items-center gap-2 border-t-2 border-ink bg-cream p-2">
          <p
            className={cn(
              "min-w-0 flex-1 truncate rounded-full border-[1.5px] border-ink bg-paper px-3 py-2 text-sm",
              state && "text-muted",
            )}
          >
            {state ? "…" : SCRIPT}
          </p>
          <button
            type="button"
            onClick={onSend}
            disabled={Boolean(state) || starting}
            aria-label={t.demo.tapSend}
            title={t.demo.tapSend}
            className={cn(
              "relative grid h-10 w-10 shrink-0 place-items-center rounded-full border-[1.5px] border-ink bg-orange font-bold",
              "transition-transform hover:scale-105 disabled:opacity-40",
            )}
          >
            {!state && !reduce && (
              <span className="animate-ping-ring absolute inset-0 rounded-full border-2 border-orange" />
            )}
            ➤
          </button>
        </footer>
      </div>
      {!state && (
        <p className="py-1.5 text-center font-mono text-[0.7rem] text-paper">{t.demo.tapSend} ↑</p>
      )}
    </section>
  );
}
