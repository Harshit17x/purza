"use client";

import type { Candidate, Fulfilment, Offer, OrgDirectoryEntry, PartRequest } from "@purza/shared";
import { useState } from "react";
import Link from "next/link";
import { ArrowUpRight, List, Map as MapIcon, Radar as RadarIcon } from "lucide-react";
import { useLocale } from "@/lib/client/locale-provider";
import { formatDistance } from "@/lib/client/format";
import type { MapPoint } from "./street-map";
import { StreetMap, useStreetMap, streetEnabled } from "./locations";

type Position = { lat: number; lon: number };
type Props = {
  request: PartRequest | null;
  candidates: Candidate[];
  offers: Offer[];
  fulfilment: Fulfilment | null;
  orgs: OrgDirectoryEntry[];
  shops?: { orgId: string; label: string }[];
  replay?: boolean;
};

const colors = {
  asked: "var(--lilac)",
  yes: "var(--acid)",
  no: "#fffaf7",
  chosen: "var(--lemon)",
  buyer: "#ff8ebf",
};

function bearing(origin: Position, p: Position) {
  return Math.atan2(
    origin.lat - p.lat,
    (p.lon - origin.lon) * Math.cos((origin.lat * Math.PI) / 180),
  );
}

// The diagram uses the engine's ring, with separated labels even for co-located shops.
function layout(pins: Array<{ angle: number; ring: number; distance: number }>) {
  const placed: { x: number; y: number }[] = [];
  for (const { angle, ring, distance } of pins) {
    const near = ring === 1;
    const radius = near
      ? 55 + 32 * Math.min(distance / 5000, 1)
      : ring === 2
        ? 125 + 24 * Math.min(distance / 25000, 1)
        : 180;
    let best = { x: 0, y: 0 },
      space = -1;
    for (let n = 0; n < 64; n++) {
      const a = angle + (Math.ceil(n / 2) * (n % 2 ? -1 : 1) * Math.PI) / 16;
      const r = n < 32 ? radius : near ? 88 : 150;
      const x = 200 + r * Math.cos(a),
        y = 200 + r * Math.sin(a);
      const gap = Math.min(...placed.map((p) => Math.hypot(x - p.x, y - p.y)));
      if (gap > space) {
        best = { x, y };
        space = gap;
      }
      if (gap >= 38) break;
    }
    placed.push(best);
  }
  return placed;
}

export function Radar(props: Props) {
  return <ContactMap key={props.request?.id ?? "idle"} {...props} />;
}

function ContactMap({ request, candidates, offers, fulfilment, orgs, shops, replay }: Props) {
  const { t } = useLocale();
  const street = useStreetMap();
  const [mode, view] = useState<"diagram" | "street" | "list">(
    streetEnabled && !replay ? "street" : "diagram",
  );
  const [selection, pick] = useState<string | null>(null);
  const origin = request?.location;
  const closed = request && ["done", "accepted", "fulfilling", "failed"].includes(request.status);
  const chosen = offers.find((o) => o.status === "accepted")?.orgId;
  const byId = new Map(orgs.map((o) => [o.id, o]));
  const names = new Map(shops?.map((s) => [s.orgId, s.label]));
  const rows = candidates
    .filter((c) => c.pingedAt)
    .sort(
      (a, b) =>
        a.pingedAt!.localeCompare(b.pingedAt!) ||
        a.orgMasked.distanceM - b.orgMasked.distanceM ||
        a.orgId.localeCompare(b.orgId),
    )
    .map((c, i) => {
      const org = byId.get(c.orgId);
      const symbol =
        names.get(c.orgId)?.split(" ").pop() ??
        (i < 26 ? String.fromCharCode(65 + i) : String(i + 1));
      const label = t.geo.shop + " " + symbol;
      const offer = offers.find((o) => o.orgId === c.orgId);
      const kind =
        chosen === c.orgId
          ? "chosen"
          : offer && offer.status !== "released"
            ? "yes"
            : closed || c.reply === "dont_have" || c.reply === "no_reply"
              ? "no"
              : "asked";
      const detail =
        kind === "chosen"
          ? t.geo.chosen
          : offer?.status === "released"
            ? t.live.released
            : c.reply
              ? t.live.reply[c.reply]
              : c.repliedAt
                ? t.geo.partial
                : closed
                  ? t.live.reply.no_reply
                  : t.live.reply.waiting;
      const distance = c.orgMasked.distanceM;
      return {
        id: c.orgId,
        org,
        symbol,
        label,
        kind,
        detail,
        color: colors[kind],
        ring: c.ring,
        distance,
        text: t.live.orgType[c.orgMasked.type] + " · " + c.orgMasked.areaLabel,
      };
    });
  const pins = rows.flatMap((row) =>
    row.org && origin
      ? [
          {
            ...row,
            lat: row.org.approxLat,
            lon: row.org.approxLon,
            angle: bearing(origin, { lat: row.org.approxLat, lon: row.org.approxLon }),
          },
        ]
      : [],
  );
  const xy = layout(pins);
  const points: MapPoint[] = origin
    ? [
        {
          id: "buyer",
          lat: +origin.lat.toFixed(3),
          lon: +origin.lon.toFixed(3),
          symbol: "★",
          label: t.geo.buyer,
          color: colors.buyer,
        },
        ...pins.map((p) => ({ ...p, label: p.label + " · " + p.text + " · " + p.detail })),
      ]
    : [];
  const selected = rows.find((p) => p.id === selection);
  const active = mode === "street" && (!street.enabled || !points.length) ? "diagram" : mode;
  const current = selected ?? rows.find((p) => p.id === chosen);
  const tabs = [
    { id: "diagram", label: t.geo.diagram, icon: RadarIcon },
    { id: "street", label: t.geo.street, icon: MapIcon },
    { id: "list", label: t.geo.list + " (" + rows.length + ")", icon: List },
  ] as const;
  const rider = fulfilment?.track?.at(-1);
  const spoke = pins.findIndex((p) => p.id === chosen);
  const supplier = xy[spoke];
  const source = pins[spoke];
  const remaining =
    origin && supplier && source && rider && fulfilment?.status !== "delivered"
      ? Math.min(
          1,
          Math.hypot(rider.lon - origin.lon, rider.lat - origin.lat) /
            Math.max(1e-6, Math.hypot(source.lon - origin.lon, source.lat - origin.lat)),
        )
      : null;
  return (
    <figure className="contact-map">
      <figcaption className="sr-only">{t.live.mapTitle}</figcaption>
      <div className="geo-switch">
        {tabs
          .filter((tab) => tab.id !== "street" || (street.enabled && points.length))
          .map(({ id, label, icon: Icon }) => (
            <button key={id} aria-pressed={active === id} onClick={() => view(id)}>
              <Icon size={15} />
              {label}
            </button>
          ))}
      </div>
      {street.notice}
      {active === "list" ? (
        <ul className="contact-list">
          {rows.length === 0 && <li>{t.pitch.noShops}</li>}
          {rows.map((row) => (
            <li key={row.id}>
              <button
                disabled={!row.org}
                onClick={() => {
                  pick(row.id);
                  view(street.enabled && !replay ? "street" : "diagram");
                }}
              >
                <i style={{ background: row.color }}>{row.symbol}</i>
                <span>
                  <b>
                    {row.label} · {formatDistance(row.distance)}
                  </b>
                  <small>{row.text}</small>
                  <small>{row.detail}</small>
                </span>
                <ArrowUpRight size={16} />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <>
          {active === "street" ? (
            <StreetMap
              points={points}
              selected={selection}
              onPick={pick}
              onError={street.onError}
            />
          ) : (
            <div className="diagram">
              <svg viewBox="0 0 400 400" aria-hidden="true">
                <circle
                  cx="200"
                  cy="200"
                  r="166"
                  fill="#eee9ff"
                  stroke="#8876c5"
                  strokeWidth="1.5"
                />
                <circle
                  cx="200"
                  cy="200"
                  r="106"
                  fill="#dfd3ff"
                  stroke="#9173e2"
                  strokeWidth="1.5"
                  strokeDasharray="4 6"
                />
                <path d="M34 200H366 M200 34V366" stroke="#5d418c26" />
                <text x="200" y="24" textAnchor="middle">
                  {t.live.ring2}
                </text>
                <text x="200" y="86" textAnchor="middle">
                  {t.live.ring1}
                </text>
                {pins.map((p, i) => (
                  <line
                    key={p.id}
                    x1={200}
                    y1={200}
                    x2={xy[i]!.x}
                    y2={xy[i]!.y}
                    stroke={p.kind === "chosen" ? "#5823ee" : "#827597"}
                    strokeDasharray={p.kind === "chosen" ? "" : "5 5"}
                    strokeWidth={p.kind === "chosen" ? 4 : 1.5}
                  />
                ))}
                {supplier && remaining !== null && (
                  <circle
                    cx={200 + (supplier.x - 200) * remaining}
                    cy={200 + (supplier.y - 200) * remaining}
                    r="8"
                    fill="#5823ee"
                    stroke="white"
                    strokeWidth="3"
                  />
                )}
              </svg>
              <div className="pin-grid">
                <span className="origin">★</span>
                {pins.map((p, i) => (
                  <button
                    key={p.id}
                    className="diagram-pin"
                    aria-pressed={current?.id === p.id}
                    aria-label={p.label + " · " + p.text + " · " + p.detail}
                    onClick={() => pick(p.id)}
                    style={{
                      left: xy[i]!.x / 4 + "%",
                      top: xy[i]!.y / 4 + "%",
                      background: p.color,
                    }}
                  >
                    {p.symbol}
                  </button>
                ))}
              </div>
            </div>
          )}
          <div className="map-key">
            <span>★ {t.geo.buyer}</span>
            {(["asked", "yes", "no", "chosen"] as const)
              .filter((k) => rows.some((r) => r.kind === k))
              .map((k) => (
                <span key={k}>
                  <i style={{ background: colors[k] }} />
                  {
                    {
                      asked: t.live.legendAsked,
                      yes: t.live.legendYes,
                      no: t.live.legendNo,
                      chosen: t.geo.chosen,
                    }[k]
                  }
                </span>
              ))}
          </div>
          <div className="pin-info" aria-live="polite">
            {selection === "buyer" ? (
              t.geo.buyer + " · " + (request?.location.clusterId ?? "")
            ) : current ? (
              <>
                <strong>
                  {current.label} · {formatDistance(current.distance)} · {current.detail}
                </strong>
                <small>{current.text}</small>
              </>
            ) : rows.length ? (
              t.geo.select
            ) : (
              t.pitch.noShops
            )}
          </div>
        </>
      )}
      <div className="map-note">
        <span>{active === "diagram" ? t.live.demoData : t.geo.approx}</span>
        <Link href="/network">{t.geo.directory} ↗</Link>
      </div>
    </figure>
  );
}
