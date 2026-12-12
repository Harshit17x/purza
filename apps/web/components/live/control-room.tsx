"use client";

import type {
  Cluster,
  KpiMetric,
  KpiSnapshot,
  OrgDirectoryEntry,
  PartRequest,
} from "@purza/shared";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { HonestyPill } from "@/components/ui/honesty-pill";
import { cn } from "@/lib/client/cn";
import { formatElapsedMs, formatIstTime } from "@/lib/client/format";
import { useLocale } from "@/lib/client/locale-provider";
import { MocksGate } from "@/lib/client/mock-provider";
import { useControlRoom } from "@/lib/client/use-control-room";
import { useRequestStream } from "@/lib/client/use-request-stream";
import { Radar } from "./radar";
import { CandidateRow, OfferCard, StatusChip, useNow } from "./shared";

const ACTIVE = new Set(["parsing", "needs_info", "searching", "offers", "accepted", "fulfilling"]);

export function ControlRoomScreen() {
  return (
    <MocksGate>
      <ControlRoom />
    </MocksGate>
  );
}

function ControlRoom() {
  const { t } = useLocale();
  const room = useControlRoom({ limit: 30 });
  const [selected, setSelected] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  // Requests started in the last two hours (a test run) go first; the seeded day follows.
  const requests = useMemo(() => {
    const now = Date.now();
    const fresh = (r: PartRequest) => {
      const age = now - Date.parse(r.createdAt);
      return age >= 0 && age < 2 * 3_600_000;
    };
    return [...room.requests.filter(fresh), ...room.requests.filter((r) => !fresh(r))];
  }, [room.requests]);

  // Default to the request with the most to show: offers first, then the search, then anything.
  useEffect(() => {
    if (selected && requests.some((r) => r.id === selected)) return;
    const pick =
      requests.find((r) => r.status === "offers" || r.status === "fulfilling") ??
      requests.find((r) => ACTIVE.has(r.status)) ??
      requests[0];
    if (pick) setSelected(pick.id);
  }, [requests, selected]);

  async function send() {
    setSending(true);
    try {
      const run = await room.runDemo("hingna-bearing", 1);
      setSelected(run.requestId);
    } finally {
      setSending(false);
    }
  }

  async function reset() {
    setSelected(null);
    await room.resetDemo();
  }

  const clusterName = useMemo(
    () => new Map<string, string>(room.clusters.map((c: Cluster) => [c.id, c.name])),
    [room.clusters],
  );

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-4">
        <div>
          <p className="font-mono text-sm font-semibold tracking-widest text-violet-deep uppercase">
            {t.room.kicker}
          </p>
          <h1 className="display mt-2 text-[clamp(2.1rem,4vw,3.4rem)]">{t.room.title}</h1>
          <p className="mt-2 max-w-xl text-ink-2">{t.room.body}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <HonestyPill basis={room.mode === "simulated" ? "simulated" : "measured"} />
          <Button tone="orange" onClick={send} disabled={sending}>
            {t.room.send}
            <span aria-hidden>▶</span>
          </Button>
          <Button tone="paper" onClick={reset}>
            {t.room.reset}
          </Button>
        </div>
      </div>

      <Kpis kpis={room.kpis} />

      {room.isError ? (
        <div
          role="alert"
          className="pop-lg mt-6 flex flex-wrap items-center justify-between gap-4 rounded-[1.75rem] bg-rose-soft p-5"
        >
          <p className="font-semibold">{t.room.error}</p>
          <Button tone="ink" onClick={() => void room.refetch()}>
            {t.room.retry}
          </Button>
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-1 gap-5 lg:h-[clamp(32rem,calc(100dvh-9rem),44rem)] lg:grid-cols-[21rem_minmax(0,1fr)]">
          <section className="pop-lg flex max-h-[28rem] min-h-0 flex-col rounded-[1.75rem] bg-cream lg:max-h-none">
            <div className="flex items-baseline justify-between border-b-2 border-ink px-5 py-4">
              <h2 className="font-semibold">{t.room.requests}</h2>
              <span className="font-mono text-sm text-ink-2 tabular">{room.requests.length}</span>
            </div>
            {room.isLoading ? (
              <ListSkeleton />
            ) : requests.length === 0 ? (
              <div className="grid flex-1 place-items-center p-6 text-center">
                <div>
                  <p className="text-ink-2">{t.room.empty}</p>
                  <Button tone="orange" className="mt-4" onClick={send} disabled={sending}>
                    {t.room.send}
                  </Button>
                </div>
              </div>
            ) : (
              <ul className="min-h-0 flex-1 space-y-2 overflow-y-auto p-3">
                <AnimatePresence initial={false}>
                  {requests.map((r) => (
                    <RequestItem
                      key={r.id}
                      r={r}
                      cluster={clusterName.get(r.location.clusterId) ?? r.location.clusterId}
                      active={r.id === selected}
                      onPick={() => setSelected(r.id)}
                    />
                  ))}
                </AnimatePresence>
              </ul>
            )}
          </section>

          {selected ? (
            <Detail id={selected} cluster={clusterName} orgs={room.orgs} />
          ) : (
            <section className="pop-lg grid min-h-[20rem] place-items-center rounded-[1.75rem] bg-paper-2 p-6 text-center text-ink-2">
              {t.room.pick}
            </section>
          )}
        </div>
      )}
    </div>
  );
}

function RequestItem({
  r,
  cluster,
  active,
  onPick,
}: {
  r: PartRequest;
  cluster: string;
  active: boolean;
  onPick: () => void;
}) {
  return (
    <motion.li layout initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }}>
      <button
        type="button"
        onClick={onPick}
        aria-current={active}
        className={cn(
          "w-full rounded-2xl border-2 p-3 text-left transition-colors",
          active
            ? "border-ink bg-orange-soft shadow-[3px_3px_0_0_var(--color-ink)]"
            : "border-transparent hover:border-ink hover:bg-paper",
        )}
      >
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono font-bold">
            {r.parsed?.designation ?? r.parsed?.family ?? "—"}
          </span>
          <StatusChip status={r.status} />
        </div>
        <p className="mt-1 truncate text-sm text-ink-2">{r.raw.text ?? "📷"}</p>
        <p className="mt-1 flex justify-between gap-2 text-xs text-muted">
          <span className="truncate">{cluster}</span>
          <When iso={r.createdAt} live={ACTIVE.has(r.status)} />
        </p>
      </button>
    </motion.li>
  );
}

/** Elapsed clock for fresh requests, IST time for older ones. */
function When({ iso, live }: { iso: string; live: boolean }) {
  const started = Date.parse(iso);
  const now = useNow(1000, live);
  const age = now - started;
  const fresh = live && age >= 0 && age < 2 * 3_600_000;
  return (
    <span className="shrink-0 font-mono tabular">
      {fresh ? formatElapsedMs(age) : formatIstTime(iso)}
    </span>
  );
}

function Detail({
  id,
  cluster,
  orgs,
}: {
  id: string;
  cluster: Map<string, string>;
  orgs: OrgDirectoryEntry[];
}) {
  const { t } = useLocale();
  const s = useRequestStream(id);
  const r = s.request;

  if (s.isError) {
    return (
      <section className="pop-lg grid place-items-center rounded-[1.75rem] bg-rose-soft p-6 text-center">
        <div>
          <p className="font-semibold">{t.room.error}</p>
          <Button tone="ink" className="mt-3" onClick={() => void s.refetch()}>
            {t.room.retry}
          </Button>
        </div>
      </section>
    );
  }
  if (!r) {
    return (
      <section className="pop-lg animate-pulse rounded-[1.75rem] bg-paper-2" aria-busy="true" />
    );
  }

  const sortedOffers = [...s.offers].sort(
    (a, b) =>
      (a.status === "accepted" ? 0 : a.status === "open" ? 1 : 2) -
        (b.status === "accepted" ? 0 : b.status === "open" ? 1 : 2) || b.score - a.score,
  );
  const bestOpen = s.offers
    .filter((o) => o.status === "open")
    .reduce<string | null>(
      (best, o) =>
        !best || o.score > (s.offers.find((x) => x.id === best)?.score ?? 0) ? o.id : best,
      null,
    );

  return (
    <section className="pop-lg flex min-h-0 flex-col overflow-hidden rounded-[1.75rem] bg-cream">
      <header className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b-2 border-ink bg-paper px-5 py-4">
        <span className="font-mono text-xl font-bold">
          {r.parsed?.designation ?? r.parsed?.family ?? "—"}
          {r.parsed && <span className="text-ink-2"> × {r.parsed.qty}</span>}
        </span>
        <StatusChip status={r.status} />
        <span className="text-sm text-ink-2">
          {cluster.get(r.location.clusterId) ?? r.location.clusterId}
        </span>
        <span className="ml-auto text-sm text-muted">
          <When iso={r.createdAt} live={ACTIVE.has(r.status)} />
        </span>
        <p className="w-full truncate text-sm text-ink-2">“{r.raw.text ?? "📷"}”</p>
      </header>

      <div className="grid min-h-0 flex-1 gap-0 md:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        <div className="flex h-[24rem] flex-col border-ink p-4 md:h-auto md:min-h-0 md:border-r-2">
          <Radar
            request={r}
            candidates={s.candidates}
            offers={s.offers}
            fulfilment={s.fulfilment}
            orgs={orgs}
          />
        </div>

        <div className="min-h-0 space-y-5 overflow-y-auto bg-paper-2/60 p-4">
          <div>
            <h3 className="mb-2 flex items-baseline justify-between font-semibold">
              {t.room.offers}
              <span className="font-mono text-sm font-normal text-ink-2">{s.offers.length}</span>
            </h3>
            {sortedOffers.length === 0 ? (
              <p className="rounded-2xl border-2 border-dashed border-ink/40 p-4 text-center text-sm text-ink-2">
                {t.room.noOffers}
              </p>
            ) : (
              <div className="space-y-3">
                {sortedOffers.map((o) => (
                  <OfferCard key={o.id} offer={o} best={o.id === bestOpen} />
                ))}
              </div>
            )}
          </div>

          {s.candidates.length > 0 && (
            <div>
              <h3 className="mb-2 flex items-baseline justify-between font-semibold">
                {t.room.candidates}
                <span className="font-mono text-sm font-normal text-ink-2">
                  {s.candidates.length}
                </span>
              </h3>
              <ul className="space-y-2">
                {[...s.candidates]
                  .sort((a, b) => a.ring - b.ring || b.pHas - a.pHas)
                  .map((c) => (
                    <CandidateRow key={c.orgId} c={c} />
                  ))}
              </ul>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

const KPI_KEYS = ["ttfc", "matchRate", "responseRate", "freshness"] as const;
const LOWER_IS_BETTER = new Set<string>(["ttfc", "freshness"]);
const KPI_TONE = ["bg-lime-soft", "bg-sky-soft", "bg-pink-soft", "bg-violet-soft"];

function Kpis({ kpis }: { kpis: KpiSnapshot | null }) {
  const { t } = useLocale();
  return (
    <section aria-label={t.room.kpis} className="mt-8">
      <p className="mb-3 font-mono text-xs font-semibold tracking-widest text-ink-2 uppercase">
        {t.room.kpis}
      </p>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {KPI_KEYS.map((key, i) => (
          <KpiCard
            key={key}
            label={t.room.kpi[key]}
            metric={kpis?.metrics[key] ?? null}
            lowerBetter={LOWER_IS_BETTER.has(key)}
            tone={KPI_TONE[i]!}
          />
        ))}
      </div>
    </section>
  );
}

function KpiCard({
  label,
  metric,
  lowerBetter,
  tone,
}: {
  label: string;
  metric: KpiMetric | null;
  lowerBetter: boolean;
  tone: string;
}) {
  const { t } = useLocale();
  const fmt = (v: number) =>
    metric?.unit === "sec"
      ? formatElapsedMs(v * 1000)
      : metric?.unit === "ratio"
        ? `${Math.round(v * 100)}%`
        : metric?.unit === "min"
          ? `${Math.round(v)} min`
          : `${Math.round(v)} ${t.room.days}`;
  const value = metric?.value ?? null;
  const met =
    value !== null && metric?.target != null
      ? lowerBetter
        ? value <= metric.target
        : value >= metric.target
      : null;

  return (
    <div className={cn("rounded-2xl border-2 border-ink p-4", tone)}>
      <div className="flex items-start justify-between gap-2">
        <p className="text-sm leading-tight font-semibold">{label}</p>
        {metric && <HonestyPill basis={metric.basis} className="shrink-0" />}
      </div>
      <div className="mt-2 flex items-end justify-between gap-2">
        <p className="display text-3xl tabular sm:text-4xl">{value === null ? "—" : fmt(value)}</p>
        {metric && metric.series.length > 1 && <Spark points={metric.series.map((p) => p.value)} />}
      </div>
      <p className="mt-1 flex items-center gap-1.5 text-xs text-ink-2">
        {value === null ? (
          t.room.noData
        ) : (
          <>
            {met !== null && (
              <span
                className={cn(
                  "h-2 w-2 rounded-full border border-ink",
                  met ? "bg-teal" : "bg-rose",
                )}
                aria-hidden
              />
            )}
            {metric?.target != null && (
              <>
                {t.room.target} {lowerBetter ? "≤" : "≥"} {fmt(metric.target)}
              </>
            )}
            <span className="text-muted">· n={metric?.n}</span>
          </>
        )}
      </p>
    </div>
  );
}

function Spark({ points }: { points: number[] }) {
  const w = 72;
  const h = 26;
  const min = Math.min(...points);
  const max = Math.max(...points);
  const span = max - min || 1;
  const d = points
    .map((v, i) => `${(i / (points.length - 1)) * w},${h - 2 - ((v - min) / span) * (h - 4)}`)
    .join(" ");
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="h-7 w-[4.5rem] shrink-0" aria-hidden>
      <polyline
        points={d}
        fill="none"
        stroke="var(--color-ink)"
        strokeWidth={2}
        strokeLinejoin="round"
      />
    </svg>
  );
}

function ListSkeleton() {
  return (
    <ul className="space-y-2 p-3" aria-busy="true">
      {[0, 1, 2, 3].map((i) => (
        <li key={i} className="h-20 animate-pulse rounded-2xl bg-paper-2" />
      ))}
    </ul>
  );
}
