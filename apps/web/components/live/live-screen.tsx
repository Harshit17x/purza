"use client";

import { useQuery } from "@tanstack/react-query";
import { AnimatePresence, motion } from "motion/react";
import QRCode from "qrcode";
import { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { runSimScenario } from "@/lib/client/api";
import { cn } from "@/lib/client/cn";
import { formatDistance, formatElapsedMs, formatIstTime } from "@/lib/client/format";
import { useLocale } from "@/lib/client/locale-provider";
import type { LiveFeed, LiveMessage, LiveShop } from "@/lib/server/live-feed";
import { Radar } from "./radar";
import { fill, StatusChip, useNow, useOrgs } from "./shared";

const BOT = process.env.NEXT_PUBLIC_TELEGRAM_BOT_USERNAME || "Purza_bot";
const BOT_URL = `https://t.me/${BOT}`;
const DONE = new Set(["done", "failed"]);

async function fetchFeed(id: string | null): Promise<LiveFeed> {
  const res = await fetch(`/api/live${id ? `?request=${encodeURIComponent(id)}` : ""}`, {
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`live feed ${res.status}`);
  return (await res.json()) as LiveFeed;
}

/** /live — a breakdown as both sides see it on Telegram, with Purza's search in the middle. */
export function LiveScreen() {
  const { t } = useLocale();
  const [pinned, setPinned] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);
  const feed = useQuery({
    queryKey: ["live", pinned],
    queryFn: () => fetchFeed(pinned),
    refetchInterval: 2000,
    refetchIntervalInBackground: false,
  });
  const orgs = useOrgs();
  const data = feed.data;
  const state = data?.state ?? null;
  const request = state?.request ?? null;

  async function simulate() {
    setStarting(true);
    try {
      await runSimScenario("hingna-bearing", 4);
      setPinned(null);
      await feed.refetch();
    } finally {
      setStarting(false);
    }
  }

  return (
    <div className="mx-auto max-w-[96rem] px-4 sm:px-6">
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
        <div>
          <p className="font-mono text-sm font-semibold tracking-widest text-violet-deep uppercase">
            <span className="mr-2 inline-block h-2 w-2 animate-pulse rounded-full bg-rose align-middle" />
            {t.pitch.kicker}
          </p>
          <h1 className="display mt-2 text-[clamp(2.1rem,4vw,3.4rem)]">{t.pitch.title}</h1>
          <p className="mt-2 max-w-2xl text-ink-2">{t.pitch.body}</p>
        </div>
        <TryCard onSimulate={simulate} starting={starting} />
      </div>

      <StatsBar feed={data} />

      <div className="mt-5 grid grid-cols-1 gap-5 xl:h-[clamp(34rem,calc(100dvh-14rem),48rem)] xl:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)_minmax(0,1fr)]">
        <BuyerChat messages={data?.messages ?? []} loading={feed.isLoading} />
        <section className="pop-lg flex min-h-[26rem] flex-col overflow-hidden rounded-[1.75rem] bg-cream">
          <PanelHead title={t.pitch.map} />
          <div className="min-h-0 flex-1 p-3">
            <Radar
              request={request}
              candidates={state?.candidates ?? []}
              offers={state?.offers ?? []}
              fulfilment={state?.fulfilment ?? null}
              orgs={orgs}
            />
          </div>
        </section>
        <ShopChats shops={data?.shops ?? []} messages={data?.messages ?? []} />
      </div>

      <RecentStrip
        feed={data}
        pinned={pinned}
        onPick={(id) => setPinned(id)}
        onLatest={() => setPinned(null)}
      />
      <p className="mt-3 text-xs text-ink-2">{t.pitch.codeHidden}</p>
    </div>
  );
}

function PanelHead({
  title,
  sub,
  right,
}: {
  title: string;
  sub?: string;
  right?: React.ReactNode;
}) {
  return (
    <div className="flex items-start justify-between gap-3 border-b-2 border-ink px-5 py-3">
      <div>
        <h2 className="font-semibold">{title}</h2>
        {sub && <p className="text-xs text-ink-2">{sub}</p>}
      </div>
      {right}
    </div>
  );
}

function TryCard({ onSimulate, starting }: { onSimulate: () => void; starting: boolean }) {
  const { t } = useLocale();
  const [svg, setSvg] = useState("");
  useEffect(() => {
    void QRCode.toString(BOT_URL, {
      type: "svg",
      margin: 1,
      color: { dark: "#26150d", light: "#00000000" },
    })
      .then(setSvg)
      .catch(() => setSvg(""));
  }, []);
  return (
    <div className="pop-lg flex items-center gap-4 rounded-[1.75rem] bg-orange-soft p-4">
      <div
        className="h-28 w-28 shrink-0 rounded-xl border-2 border-ink bg-cream p-1.5"
        aria-label={`QR code for ${BOT_URL}`}
        role="img"
        dangerouslySetInnerHTML={{ __html: svg }}
      />
      <div className="max-w-[17rem]">
        <p className="font-semibold">{t.pitch.tryTitle}</p>
        <p className="mt-1 text-sm text-ink-2">{t.pitch.trySteps}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <a
            href={BOT_URL}
            target="_blank"
            rel="noreferrer"
            className="rounded-full border-[1.5px] border-ink bg-cream px-3 py-1 text-sm font-semibold"
          >
            {t.pitch.openBot} · @{BOT}
          </a>
          <Button tone="ink" onClick={onSimulate} disabled={starting}>
            {starting ? t.pitch.simulating : t.pitch.simulate}
          </Button>
        </div>
      </div>
    </div>
  );
}

function StatsBar({ feed }: { feed: LiveFeed | undefined }) {
  const { t } = useLocale();
  const state = feed?.state ?? null;
  const r = state?.request ?? null;
  const done = r ? DONE.has(r.status) : true;
  const now = useNow(1000, !done);
  const endAt = useMemo(() => {
    if (!r || !done || !feed) return null;
    const last = feed.messages.at(-1)?.at;
    return last ? Date.parse(last) : Date.parse(r.createdAt);
  }, [r, done, feed]);
  const elapsed = r ? (endAt ?? now) - Date.parse(r.createdAt) : 0;
  const offered = (feed?.shops ?? [])
    .filter((x) => x.repliedAt && (x.reply === "have" || x.reply === "price"))
    .map((x) => Date.parse(x.repliedAt!));
  const firstOffer = r && offered.length ? Math.min(...offered) - Date.parse(r.createdAt) : null;
  const asked = state?.candidates.filter((c) => c.pingedAt).length ?? 0;
  const part = r?.parsed
    ? `${r.parsed.designation ?? r.parsed.family}${r.parsed.qty ? ` × ${r.parsed.qty}` : ""}`
    : "—";

  const cells: { label: string; value: string; tone?: string }[] = [
    {
      label: t.pitch.down,
      value: r ? formatElapsedMs(Math.max(0, elapsed)) : "—",
      tone: done ? "" : "bg-rose-soft",
    },
    { label: t.pitch.part, value: part },
    { label: t.pitch.asked, value: String(asked) },
    { label: t.pitch.offers, value: String(state?.offers.length ?? 0) },
    { label: t.pitch.firstOffer, value: firstOffer !== null ? formatElapsedMs(firstOffer) : "—" },
  ];
  return (
    <div className="pop mt-6 flex flex-wrap items-stretch gap-px overflow-hidden rounded-[1.25rem] border-2 border-ink bg-ink">
      {cells.map((c) => (
        <div key={c.label} className={cn("min-w-[9rem] flex-1 bg-cream px-4 py-3", c.tone)}>
          <p className="font-mono text-[11px] tracking-widest text-ink-2 uppercase">{c.label}</p>
          <p className="mt-1 font-mono text-xl font-semibold tabular">{c.value}</p>
        </div>
      ))}
      <div className="flex min-w-[9rem] flex-1 items-center bg-cream px-4 py-3">
        {r ? <StatusChip status={r.status} /> : <span className="text-sm text-ink-2">—</span>}
      </div>
    </div>
  );
}

function useStickToBottom(dep: unknown) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [dep]);
  return ref;
}

function BuyerChat({ messages, loading }: { messages: LiveMessage[]; loading: boolean }) {
  const { t } = useLocale();
  const mine = messages.filter((m) => m.side === "buyer");
  const ref = useStickToBottom(mine.length);
  return (
    <section className="pop-lg flex min-h-[26rem] flex-col overflow-hidden rounded-[1.75rem] bg-cream">
      <PanelHead title={t.pitch.buyerChat} sub={t.pitch.buyerSub} />
      <div ref={ref} className="min-h-0 flex-1 space-y-2 overflow-y-auto p-4">
        {mine.length === 0 && !loading && <p className="text-sm text-ink-2">{t.pitch.waiting}</p>}
        <AnimatePresence initial={false}>
          {mine.map((m) => (
            <Bubble key={m.id} m={m} mineSide="in" />
          ))}
        </AnimatePresence>
      </div>
    </section>
  );
}

/** One chat bubble. `mineSide` = the direction drawn on the right (the person, not Purza). */
function Bubble({
  m,
  mineSide,
  compact,
}: {
  m: LiveMessage;
  mineSide: "in" | "out";
  compact?: boolean;
}) {
  const { t } = useLocale();
  const right = m.dir === mineSide;
  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className={cn("flex", right ? "justify-end" : "justify-start")}
    >
      <div
        className={cn(
          "max-w-[85%] rounded-2xl border-[1.5px] border-ink px-3 py-2 whitespace-pre-line",
          compact ? "text-xs" : "text-sm",
          right ? "rounded-br-sm bg-lime" : "rounded-bl-sm bg-paper",
        )}
      >
        {!right && (
          <p className="mb-0.5 font-mono text-[10px] font-semibold text-violet-deep">
            {t.pitch.purza}
          </p>
        )}
        {m.body}
        <p className="mt-1 text-right font-mono text-[10px] text-ink-2">{formatIstTime(m.at)}</p>
      </div>
    </motion.div>
  );
}

const REPLY_STYLE: Record<string, string> = {
  have: "bg-lime",
  price: "bg-lime",
  dont_have: "bg-rose-soft",
  no_reply: "bg-paper",
  waiting: "bg-sky-soft",
};

function ShopChats({ shops, messages }: { shops: LiveShop[]; messages: LiveMessage[] }) {
  const { t } = useLocale();
  const byShop = useMemo(() => {
    const m = new Map<string, LiveMessage[]>();
    for (const msg of messages) if (msg.shop) m.set(msg.shop, [...(m.get(msg.shop) ?? []), msg]);
    return m;
  }, [messages]);
  // Shops that answered float up, in the order they answered.
  const ordered = useMemo(
    () =>
      [...shops].sort((a, b) => {
        const ra = a.repliedAt ? Date.parse(a.repliedAt) : Infinity;
        const rb = b.repliedAt ? Date.parse(b.repliedAt) : Infinity;
        return ra - rb || a.distanceM - b.distanceM;
      }),
    [shops],
  );
  return (
    <section className="pop-lg flex min-h-[26rem] flex-col overflow-hidden rounded-[1.75rem] bg-cream">
      <PanelHead
        title={t.pitch.shopsTitle}
        sub={t.pitch.shopsSub}
        right={<span className="font-mono text-sm text-ink-2 tabular">{shops.length}</span>}
      />
      <ul className="min-h-0 flex-1 space-y-3 overflow-y-auto p-3">
        {ordered.length === 0 && <li className="p-2 text-sm text-ink-2">{t.pitch.noShops}</li>}
        <AnimatePresence initial={false}>
          {ordered.map((s) => {
            const key = s.reply ?? "waiting";
            const thread = byShop.get(s.label) ?? [];
            return (
              <motion.li
                key={s.orgId}
                layout
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                className="rounded-2xl border-[1.5px] border-ink bg-paper p-3"
              >
                <div className="mb-2 flex items-center justify-between gap-2">
                  <p className="font-semibold">
                    {s.label}
                    <span className="ml-2 font-mono text-xs font-normal text-ink-2">
                      {formatDistance(s.distanceM)} · {fill(t.pitch.ring, { n: s.ring })}
                    </span>
                  </p>
                  <span
                    className={cn(
                      "rounded-full border-[1.5px] border-ink px-2 py-0.5 text-xs font-semibold",
                      REPLY_STYLE[key],
                    )}
                  >
                    {t.pitch.reply[key as keyof typeof t.pitch.reply] ?? key}
                  </span>
                </div>
                <div className="space-y-1.5">
                  {thread.slice(-3).map((m) => (
                    <Bubble key={m.id} m={m} mineSide="in" compact />
                  ))}
                </div>
              </motion.li>
            );
          })}
        </AnimatePresence>
      </ul>
    </section>
  );
}

function RecentStrip({
  feed,
  pinned,
  onPick,
  onLatest,
}: {
  feed: LiveFeed | undefined;
  pinned: string | null;
  onPick: (id: string) => void;
  onLatest: () => void;
}) {
  const { t } = useLocale();
  const current = feed?.state?.request.id ?? null;
  return (
    <div className="mt-5 flex flex-wrap items-center gap-2">
      <span className="font-mono text-xs tracking-widest text-ink-2 uppercase">
        {t.pitch.earlier}
      </span>
      {(feed?.recent ?? []).map((r) => (
        <button
          key={r.id}
          type="button"
          onClick={() => onPick(r.id)}
          className={cn(
            "max-w-[16rem] truncate rounded-full border-[1.5px] border-ink px-3 py-1 text-xs",
            r.id === current ? "bg-orange text-ink" : "bg-cream",
          )}
          title={r.text}
        >
          {formatIstTime(r.createdAt)} · {r.text || r.id}
        </button>
      ))}
      <span className="ml-auto text-xs text-ink-2">
        {pinned ? (
          <button type="button" className="underline" onClick={onLatest}>
            {t.pitch.followLatest}
          </button>
        ) : (
          t.pitch.following
        )}
      </span>
    </div>
  );
}
