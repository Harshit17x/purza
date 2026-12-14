"use client";

import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AnimatePresence, motion } from "motion/react";
import QRCode from "qrcode";
import { MessageCircle, Map as MapIcon, Store } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { acceptOffer, runSimScenario } from "@/lib/client/api";
import { cn } from "@/lib/client/cn";
import { formatDistance, formatPaise, formatElapsedMs, formatIstTime } from "@/lib/client/format";
import { useLocale } from "@/lib/client/locale-provider";
import type { LiveFeed, LiveMessage, LiveShop } from "@/lib/server/live-feed";
import { Glyph } from "@/components/brand/graphics";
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
export function LiveScreen({ simulation, bot }: { simulation: boolean; bot: boolean }) {
  const { t } = useLocale();
  const [pane, changePane] = useState(1);
  const [pinned, setPinned] = useState<string | null>(null);
  const cache = useQueryClient();
  const [error, fail] = useState("");
  const [scenario, select] = useState<"hingna-bearing" | "equivalent-only" | "no-reply-escalation">(
    "hingna-bearing",
  );
  const pin = (id: string | null) => {
    setPinned(id);
    window.history.replaceState(null, "", id ? "/live?request=" + encodeURIComponent(id) : "/live");
  };
  useEffect(() => setPinned(new URLSearchParams(location.search).get("request")), []);
  const [starting, setStarting] = useState(false);
  const feed = useQuery({
    queryKey: ["live", pinned],
    queryFn: () => fetchFeed(pinned),
    refetchInterval: (q) =>
      pinned && DONE.has(q.state.data?.state?.request.status ?? "") ? false : 2000,
    retry: 1,
    refetchIntervalInBackground: false,
  });
  const orgs = useOrgs();
  const data = feed.data;
  const state = data?.state ?? null;
  const request = state?.request ?? null;

  async function simulate() {
    setStarting(true);
    try {
      fail("");
      const run = await runSimScenario(scenario, 20);
      pin(run.requestId);
      await cache.invalidateQueries({ queryKey: ["requests"] });
    } catch {
      fail("Could not start a simulation. Retry or use the replay.");
    } finally {
      setStarting(false);
    }
  }

  return (
    <div className="feed-screen mx-auto max-w-[96rem] px-4 sm:px-6">
      <div className="feed-intro grid gap-5 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
        <div>
          <p className="font-mono text-sm font-semibold tracking-widest text-violet-deep uppercase">
            <span className="mr-2 inline-block h-2 w-2 animate-pulse rounded-full bg-rose align-middle" />
            {simulation && !bot ? t.nav.live + " · " + t.honesty.simulated : t.pitch.kicker}
          </p>
          <h1 className="display mt-2 text-[clamp(2.1rem,4vw,3.4rem)]">
            {t.pitch.title}
            <Glyph kind={1} />
          </h1>
          <p className="mt-2 max-w-2xl text-ink-2">
            {simulation && !bot ? t.geo.simulation : t.pitch.body}
          </p>
        </div>
        {bot && <TryCard />}
      </div>

      <div className="operator-filter items-center">
        {simulation && (
          <>
            <select
              aria-label="Simulated scenario"
              value={scenario}
              onChange={(e) => select(e.target.value as typeof scenario)}
            >
              <option value="hingna-bearing">Hingna bearing</option>
              <option value="equivalent-only">Alternative brand</option>
              <option value="no-reply-escalation">No reply in ring 1</option>
            </select>
            <Button tone="ink" onClick={simulate} disabled={starting}>
              {starting ? t.pitch.simulating : t.pitch.simulate} · 20×
            </Button>
          </>
        )}
        <Link href="/demo" className="text-link">
          {t.nav.demo} →
        </Link>
        {feed.dataUpdatedAt > 0 && (
          <span>
            Updated {formatIstTime(new Date(feed.dataUpdatedAt).toISOString())} · Simulated ·{" "}
            {data?.speed ?? 1}×
          </span>
        )}
        {pinned && (
          <button className="text-link" onClick={() => pin(null)}>
            Follow latest
          </button>
        )}
      </div>
      {(feed.isError || error) && (
        <div className="notice warn mt-4" role="alert">
          {error || "Feed disconnected."}{" "}
          <button
            className="underline"
            onClick={() => {
              fail("");
              void feed.refetch();
            }}
          >
            {t.room.retry}
          </button>
        </div>
      )}
      {!request && !feed.isLoading && !feed.isError && (
        <div className="notice mt-4">
          No request yet. Start a simulation or follow the latest request.
        </div>
      )}
      <StatsBar feed={data} />
      {request?.status === "failed" && (
        <div className="notice warn mt-4">
          {data?.failure?.replaceAll("_", " ") ?? "No matching supplier"}.{" "}
          <Link className="text-link" href="/buyer">
            Edit request →
          </Link>
        </div>
      )}
      {request?.status === "needs_info" && (
        <div className="notice mt-4">Waiting for the buyer to clarify the part on Telegram.</div>
      )}
      {state && simulation && data?.scenario && request?.status === "offers" && (
        <div className="panel quote-picker mt-4">
          <b>Choose a quote to continue · simulated pickup</b>
          <div className="operator-filter">
            {state.offers
              .filter((o) => o.status === "open")
              .map((o) => (
                <Button
                  key={o.id}
                  disabled={starting}
                  onClick={async () => {
                    if (!o.pricePaise) {
                      setStarting(true);
                      try {
                        const res = await fetch(
                          "/api/offers/" + encodeURIComponent(o.id) + "/price",
                          { method: "POST" },
                        );
                        if (!res.ok) throw Error();
                      } catch {
                        fail("Could not request a price. Refresh and retry.");
                      } finally {
                        setStarting(false);
                        await feed.refetch();
                      }
                      return;
                    }
                    if (
                      o.partTier !== "exact" &&
                      !window.confirm("Review the alternative brand before accepting. Continue?")
                    )
                      return;
                    setStarting(true);
                    fail("");
                    try {
                      const next = await acceptOffer(o.id, "pickup", {
                        expectedPricePaise: o.pricePaise,
                        reviewed: o.partTier !== "exact",
                      });
                      cache.setQueryData(["request", o.requestId], next);
                      await Promise.all(
                        ["requests", "kpis"].map((k) => cache.invalidateQueries({ queryKey: [k] })),
                      );
                    } catch {
                      fail("This quote could not be reserved. Check the refreshed offers.");
                    } finally {
                      await feed.refetch();
                      setStarting(false);
                    }
                  }}
                >
                  {!o.pricePaise ? "Ask for price" : o.partTier === "exact" ? "Accept" : "Review"} ·{" "}
                  {o.qty} × {o.partLabel.split(" ball bearing")[0]} ·{" "}
                  {o.pricePaise ? formatPaise(o.qty * o.pricePaise) : "Awaiting price"}
                </Button>
              ))}
          </div>
        </div>
      )}

      <div className="pane-switch feed-switch">
        {[
          { icon: MessageCircle, label: t.geo.buyer },
          { icon: MapIcon, label: t.geo.map },
          { icon: Store, label: t.geo.shops + " · " + (data?.shops.length ?? 0) },
        ].map(({ icon: Icon, label }, i) => (
          <button key={i} aria-pressed={pane === i} onClick={() => changePane(i)}>
            <Icon size={16} />
            {label}
          </button>
        ))}
      </div>
      <div className="feed-columns" data-pane={pane}>
        <BuyerChat
          key={"buyer-" + request?.id}
          messages={data?.messages ?? []}
          loading={feed.isLoading}
          visible={pane === 0}
        />
        <section className="feed-map pop-lg flex flex-col overflow-hidden rounded-[1.75rem] bg-cream">
          <PanelHead title={t.pitch.map} />
          <div className="min-h-0 flex-1 p-3">
            <Radar
              request={request}
              candidates={state?.candidates ?? []}
              offers={state?.offers ?? []}
              fulfilment={state?.fulfilment ?? null}
              orgs={orgs}
              shops={data?.shops ?? []}
            />
          </div>
        </section>
        <ShopChats
          key={"shops-" + request?.id}
          shops={data?.shops ?? []}
          messages={data?.messages ?? []}
          closed={
            !!request && ["done", "failed", "accepted", "fulfilling"].includes(request.status)
          }
        />
      </div>

      <RecentStrip feed={data} pinned={pinned} onPick={pin} onLatest={() => pin(null)} />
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
    <div className="chat-heading flex items-start justify-between gap-3 border-b-2 border-ink px-5 py-3">
      <div>
        <h2 className="font-semibold">{title}</h2>
        {sub && <p className="text-xs text-ink-2">{sub}</p>}
      </div>
      {right}
    </div>
  );
}

function TryCard() {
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
    <div className="tg-card pop-lg flex items-center gap-4 rounded-[1.75rem] bg-orange-soft p-4">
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
  const elapsed = r ? ((endAt ?? now) - Date.parse(r.createdAt)) * (feed?.speed ?? 1) : 0;
  const firstOffer =
    r && feed?.firstConfirm
      ? (Date.parse(feed.firstConfirm) - Date.parse(r.createdAt)) * (feed.speed ?? 1)
      : null;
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
    <div className="feed-stats pop mt-6 grid gap-px overflow-hidden rounded-[1.25rem] border border-ink bg-ink">
      {cells.map((c) => (
        <div key={c.label} className={cn("min-w-0 bg-cream px-4 py-3", c.tone)}>
          <p className="font-mono text-[11px] tracking-widest text-ink-2 uppercase">{c.label}</p>
          <p className="mt-1 font-mono text-xl font-semibold tabular">{c.value}</p>
        </div>
      ))}
      <div className="min-w-0 bg-cream px-4 py-3">
        <p className="mb-1 font-mono text-[11px] tracking-widest text-ink-2 uppercase">
          {t.geo.status}
        </p>
        {r ? <StatusChip status={r.status} /> : <span className="text-sm text-ink-2">—</span>}
      </div>
    </div>
  );
}

function BuyerChat({
  messages,
  loading,
  visible,
}: {
  messages: LiveMessage[];
  loading: boolean;
  visible: boolean;
}) {
  const { t } = useLocale();
  const mine = messages.filter((m) => m.side === "buyer");
  const ref = useRef<HTMLDivElement>(null);
  const atEnd = useRef(true);
  const [jump, setJump] = useState<"first" | "latest" | null>(null);
  function updateJump(el: HTMLDivElement) {
    if (!el.clientHeight) return;
    const overflow = el.scrollHeight - el.clientHeight;
    atEnd.current = overflow - el.scrollTop < Math.min(36, overflow / 2 + 1);
    setJump(overflow <= 2 ? null : atEnd.current ? "first" : "latest");
  }
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const sync = () => {
      if (atEnd.current) el.scrollTop = el.scrollHeight;
      updateJump(el);
    };
    sync();
    const observer = new ResizeObserver(sync);
    observer.observe(el);
    return () => observer.disconnect();
  }, [mine.length, visible]);
  return (
    <section className="pop-lg flex min-h-[26rem] flex-col overflow-hidden rounded-[1.75rem] bg-cream">
      <PanelHead title={t.pitch.buyerChat} sub={t.pitch.buyerSub} />
      {jump && (
        <button
          type="button"
          className="chat-jump"
          onClick={() => {
            const el = ref.current;
            if (el) {
              el.scrollTop = jump === "first" ? 0 : el.scrollHeight;
              updateJump(el);
            }
          }}
        >
          {jump === "first" ? "↑ " + t.geo.first : "↓ " + t.geo.less}
        </button>
      )}
      <div
        ref={ref}
        className="conversation min-h-0 flex-1 space-y-2 overflow-y-auto p-4"
        tabIndex={0}
        onScroll={(e) => updateJump(e.currentTarget)}
      >
        {mine.length === 0 && !loading && <p className="text-sm text-ink-2">{t.geo.chatStart}</p>}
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

function ShopChats({
  shops,
  messages,
  closed,
}: {
  shops: LiveShop[];
  messages: LiveMessage[];
  closed: boolean;
}) {
  const { t } = useLocale();
  const [expanded, expand] = useState<Record<string, boolean>>({});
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
      <ul className="shop-conversations min-h-0 flex-1 space-y-3 overflow-y-auto p-3" tabIndex={0}>
        {ordered.length === 0 && <li className="p-2 text-sm text-ink-2">{t.pitch.noShops}</li>}
        <AnimatePresence initial={false}>
          {ordered.map((s) => {
            const key = s.reply ?? (closed ? "no_reply" : "waiting");
            const thread = byShop.get(s.label) ?? [];
            return (
              <motion.li
                key={s.orgId}
                layout
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                className="rounded-2xl border-[1.5px] border-ink bg-paper p-3"
              >
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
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
                    {!s.reply && s.repliedAt
                      ? t.geo.partial
                      : (t.pitch.reply[key as keyof typeof t.pitch.reply] ?? key)}
                  </span>
                </div>
                {thread.length > 1 && (
                  <button
                    className="chat-expand"
                    aria-expanded={!!expanded[s.orgId]}
                    onClick={() => expand((prev) => ({ ...prev, [s.orgId]: !prev[s.orgId] }))}
                  >
                    {expanded[s.orgId] ? t.geo.less : t.geo.more + " (" + thread.length + ")"}
                  </button>
                )}
                <div className="space-y-1.5">
                  {(expanded[s.orgId] ? thread : thread.slice(-1)).map((m) => (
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
    <div className="recent-strip mt-5 flex flex-wrap items-center gap-2">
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
