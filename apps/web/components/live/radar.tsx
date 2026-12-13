"use client";

import type { Candidate, Fulfilment, Offer, OrgDirectoryEntry, PartRequest } from "@purza/shared";
import { motion, useReducedMotion } from "motion/react";
import { useMemo } from "react";
import { useLocale } from "@/lib/client/locale-provider";

const SIZE = 400;
const C = SIZE / 2;
const R = 172;
const MAX_KM = 12;
const INNER_KM = 3;

interface LatLon {
  lat: number;
  lon: number;
}

/** Schematic projection: real bearing, square-root distance so nearby shops don't pile up. */
function project(origin: LatLon, p: LatLon): { x: number; y: number } {
  const dx = (p.lon - origin.lon) * Math.cos((origin.lat * Math.PI) / 180) * 111.32;
  const dy = (p.lat - origin.lat) * 110.57;
  const km = Math.hypot(dx, dy);
  if (km < 0.01) return { x: C, y: C };
  const r = Math.max(0.14, Math.sqrt(Math.min(km, MAX_KM) / MAX_KM)) * R;
  return { x: C + (dx / km) * r, y: C - (dy / km) * r };
}

const RING_IN = Math.sqrt(INNER_KM / MAX_KM) * R;

type DotKind = "asked" | "yes" | "no" | "chosen";

const DOT_FILL: Record<DotKind, string> = {
  asked: "var(--color-sky)",
  yes: "var(--color-lime)",
  no: "var(--color-paper-2)",
  chosen: "var(--color-orange)",
};

/**
 * Who Purza asked, around the buyer. Lines draw as each shop is pinged; dots turn lime when a
 * shop has the part, and the rider walks the track home after an offer is accepted.
 */
export function Radar({
  request,
  candidates,
  offers,
  fulfilment,
  orgs,
}: {
  request: PartRequest | null;
  candidates: Candidate[];
  offers: Offer[];
  fulfilment: Fulfilment | null;
  orgs: OrgDirectoryEntry[];
}) {
  const { t } = useLocale();
  const reduce = useReducedMotion();
  const origin = request?.location ?? null;

  const dots = useMemo(() => {
    if (!origin) return [];
    const byId = new Map(orgs.map((o) => [o.id, o]));
    const chosen = offers.find((o) => o.status === "accepted")?.orgId;
    const offered = new Set(offers.map((o) => o.orgId));
    // Once an offer is taken, shops that never answered stop pulsing.
    const closed = request
      ? !["parsing", "needs_info", "searching", "offers"].includes(request.status)
      : false;
    return candidates.flatMap((c) => {
      const org = byId.get(c.orgId);
      if (!org) return [];
      const kind: DotKind =
        c.orgId === chosen
          ? "chosen"
          : offered.has(c.orgId) || c.reply === "have" || c.reply === "price"
            ? "yes"
            : c.reply || closed
              ? "no"
              : "asked";
      return [
        { id: c.orgId, kind, ...project(origin, { lat: org.approxLat, lon: org.approxLon }) },
      ];
    });
  }, [origin, orgs, candidates, offers, request]);

  const track = useMemo(
    () => (origin && fulfilment?.track ? fulfilment.track.map((p) => project(origin, p)) : []),
    [origin, fulfilment?.track],
  );
  const rider = track.at(-1);
  const delivered = fulfilment?.status === "delivered";

  return (
    <figure className="flex h-full flex-col">
      <figcaption className="sr-only">{t.live.mapTitle}</figcaption>
      <div className="relative min-h-0 flex-1">
        <svg viewBox={`0 0 ${SIZE} ${SIZE}`} className="absolute inset-0 h-full w-full" role="img">
          <title>{t.live.mapTitle}</title>
          {/* rings */}
          <circle
            cx={C}
            cy={C}
            r={R}
            fill="var(--color-cream)"
            stroke="var(--color-ink)"
            strokeWidth={2}
          />
          <circle
            cx={C}
            cy={C}
            r={RING_IN}
            fill="var(--color-paper)"
            stroke="var(--color-ink)"
            strokeWidth={1.5}
            strokeDasharray="4 6"
          />
          <line x1={C - R} y1={C} x2={C + R} y2={C} stroke="var(--color-line)" strokeWidth={1} />
          <line x1={C} y1={C - R} x2={C} y2={C + R} stroke="var(--color-line)" strokeWidth={1} />
          <text
            x={C + 6}
            y={C - RING_IN - 6}
            className="fill-[var(--color-muted)] font-mono text-[11px]"
          >
            {t.live.ring1}
          </text>
          <text x={C + 6} y={C - R - 6} className="fill-[var(--color-muted)] font-mono text-[11px]">
            {t.live.ring2}
          </text>

          {/* ping lines */}
          {dots.map((d) => (
            <motion.line
              key={`l-${d.id}`}
              x1={C}
              y1={C}
              x2={d.x}
              y2={d.y}
              stroke={d.kind === "no" ? "var(--color-line)" : "var(--color-ink)"}
              strokeWidth={d.kind === "chosen" ? 2.5 : 1.25}
              strokeDasharray={d.kind === "chosen" ? undefined : "3 5"}
              initial={reduce ? false : { pathLength: 0, opacity: 0 }}
              animate={{ pathLength: 1, opacity: d.kind === "no" ? 0.5 : 0.8 }}
              transition={{ duration: 0.7, ease: "easeOut" }}
            />
          ))}

          {/* rider path */}
          {track.length > 1 && (
            <polyline
              points={track.map((p) => `${p.x},${p.y}`).join(" ")}
              fill="none"
              stroke="var(--color-orange-deep)"
              strokeWidth={3}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}

          {/* shops */}
          {dots.map((d) => (
            <g key={d.id}>
              {d.kind === "asked" && !reduce && (
                <circle cx={d.x} cy={d.y} r={9} fill="var(--color-sky)" opacity={0.35}>
                  <animate attributeName="r" values="8;16;8" dur="1.8s" repeatCount="indefinite" />
                  <animate
                    attributeName="opacity"
                    values="0.4;0;0.4"
                    dur="1.8s"
                    repeatCount="indefinite"
                  />
                </circle>
              )}
              <motion.circle
                cx={d.x}
                cy={d.y}
                fill={DOT_FILL[d.kind]}
                stroke="var(--color-ink)"
                strokeWidth={2}
                initial={reduce ? false : { r: 0 }}
                animate={{ r: d.kind === "chosen" ? 10 : 7 }}
                transition={{ type: "spring", stiffness: 320, damping: 18 }}
              />
            </g>
          ))}

          {/* rider */}
          {rider && !delivered && (
            <motion.g
              animate={{ x: rider.x, y: rider.y }}
              transition={{ duration: 0.9, ease: "linear" }}
            >
              <circle r={11} fill="var(--color-orange)" stroke="var(--color-ink)" strokeWidth={2} />
              <text textAnchor="middle" dy={4} className="text-[11px]">
                🛵
              </text>
            </motion.g>
          )}

          {/* buyer */}
          {origin && (
            <g>
              {!reduce && !delivered && (
                <circle cx={C} cy={C} r={14} fill="var(--color-rose)" opacity={0.3}>
                  <animate
                    attributeName="r"
                    values="12;24;12"
                    dur="2.2s"
                    repeatCount="indefinite"
                  />
                  <animate
                    attributeName="opacity"
                    values="0.35;0;0.35"
                    dur="2.2s"
                    repeatCount="indefinite"
                  />
                </circle>
              )}
              <circle
                cx={C}
                cy={C}
                r={12}
                fill={delivered ? "var(--color-teal)" : "var(--color-rose)"}
                stroke="var(--color-ink)"
                strokeWidth={2.5}
              />
              <text
                x={C}
                y={C + 30}
                textAnchor="middle"
                className="fill-[var(--color-ink)] text-[12px] font-semibold"
              >
                {t.live.you}
              </text>
            </g>
          )}
        </svg>
      </div>

      <ul className="mt-3 flex flex-wrap justify-center gap-x-4 gap-y-1 text-xs text-ink-2">
        <Legend color="var(--color-sky)" label={t.live.legendAsked} />
        <Legend color="var(--color-lime)" label={t.live.legendYes} />
        <Legend color="var(--color-paper-2)" label={t.live.legendNo} />
        <Legend color="var(--color-orange)" label={t.live.legendRider} />
      </ul>
      <p className="mt-1 text-center text-[0.7rem] text-muted">{t.live.demoData}</p>
    </figure>
  );
}

function Legend({ color, label }: { color: string; label: string }) {
  return (
    <li className="flex items-center gap-1.5">
      <span
        className="h-3 w-3 rounded-full border-[1.5px] border-ink"
        style={{ background: color }}
        aria-hidden
      />
      {label}
    </li>
  );
}
