"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { haversineM } from "@purza/core";
import { ArrowRight, LocateFixed, Search, X, MapPin } from "lucide-react";
import Link from "next/link";
import { useLocale } from "@/lib/client/locale-provider";
import { fetchOrgs } from "@/lib/client/api";
import { formatDistance } from "@/lib/client/format";
import { Glyph } from "@/components/brand/graphics";
import { StreetMap, useStreetMap } from "./locations";

const palettes = {
  factory: "var(--lilac)",
  dealer: "var(--acid)",
  runner: "var(--pink)",
  repair_shop: "var(--lemon)",
};
const familyLabel = (name: string) =>
  name
    .replaceAll("_", " ")
    .replace("prox sensor", "proximity sensor")
    .replace(/^(v|o) /, (_, letter: string) => letter.toUpperCase() + "-");

export function Directory() {
  const { t } = useLocale(),
    g = t.geo;
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["orgs", "all"],
    queryFn: () => fetchOrgs(),
  });
  const [area, chooseArea] = useState(""),
    [type, chooseType] = useState(""),
    [family, chooseFamily] = useState(""),
    [query, search] = useState("");
  const [selection, select] = useState<string | null>(null);
  const [loc, setLoc] = useState<{ lat: number; lon: number } | null>(null),
    [status, setStatus] = useState<"idle" | "asking" | "failed">("idle");
  const street = useStreetMap();
  function nearby() {
    if (loc) {
      setLoc(null);
      return;
    }
    if (!navigator.geolocation) return setStatus("failed");
    setStatus("asking");
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setLoc({ lat: coords.latitude, lon: coords.longitude });
        setStatus("idle");
      },
      () => setStatus("failed"),
      { timeout: 10000, maximumAge: 60000 },
    );
  }
  const orgs = (data?.orgs ?? []).filter((o) => o.isDemo);
  const families = Array.from(new Set(orgs.flatMap((o) => o.families))).sort();
  const rows = orgs
    .map((org, i) => {
      const { approxLat: lat, approxLon: lon } = org;
      const symbol = String(i + 1).padStart(2, "0");
      const label = t.live.orgType[org.type] + " " + symbol + " · " + org.areaLabel;
      return {
        org,
        label,
        symbol,
        lat,
        lon,
        id: org.id,
        color: palettes[org.type],
        distance: loc ? haversineM(loc, { lat, lon }) : 0,
      };
    })
    .filter(
      ({ org, label }) =>
        (!area || (org.clusterId ?? "outside") === area) &&
        (!type || org.type === type) &&
        (!family || org.families.some((f) => f === family)) &&
        [label, ...org.families.map(familyLabel)]
          .join(" ")
          .toLowerCase()
          .replaceAll("-", " ")
          .includes(query.trim().toLowerCase().replaceAll("-", " ")),
    )
    .sort((a, b) => a.distance - b.distance);
  const selected = rows.find((p) => p.id === selection);
  const reset = () => {
    chooseArea("");
    chooseType("");
    chooseFamily("");
    search("");
    select(null);
  };
  function pick(id: string) {
    select(id);
    if (street.enabled && window.matchMedia("(max-width: 880px)").matches)
      document.querySelector(".directory-map")?.scrollIntoView({ block: "nearest" });
  }
  return (
    <>
      <div className="work-head">
        <div>
          <div className="eyebrow">Nagpur · {t.geo.approx}</div>
          <h1 className="display">
            {g.title}
            <Glyph kind={1} />
          </h1>
        </div>
        <Link className="action dark" href="/buyer">
          {g.go} <ArrowRight size={17} />
        </Link>
      </div>
      <p>{g.about}</p>
      <div className="directory-filters">
        <label className="search-box">
          <Search size={18} />
          <input
            type="search"
            aria-label={g.find}
            placeholder={g.find}
            value={query}
            onChange={(e) => search(e.target.value)}
          />
        </label>
        <select aria-label={g.area} value={area} onChange={(e) => chooseArea(e.target.value)}>
          <option value="">{g.area}</option>
          {data?.clusters.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
          <option value="outside">{g.outside}</option>
        </select>
        <select aria-label={g.types} value={type} onChange={(e) => chooseType(e.target.value)}>
          <option value="">{g.types}</option>
          {Object.entries(t.live.orgType).map(([k, label]) => (
            <option key={k} value={k}>
              {label}
            </option>
          ))}
        </select>
        <select aria-label={g.parts} value={family} onChange={(e) => chooseFamily(e.target.value)}>
          <option value="">{g.parts}</option>
          {families.map((f) => (
            <option value={f} key={f}>
              {familyLabel(f)}
            </option>
          ))}
        </select>
      </div>
      <div className="geo-near">
        <button className="action glass" onClick={nearby} disabled={status === "asking"}>
          <LocateFixed size={17} />
          {loc ? g.clear : status === "asking" ? "…" : g.near}
        </button>
        <small role="status">{status === "failed" ? g.denied : g.locate}</small>
      </div>
      {street.notice}
      <div className="directory-count">
        <h2 aria-live="polite">
          {g.orgs} · {rows.length}
        </h2>
        {(query || type || area || family) && (
          <button className="text-link" onClick={reset}>
            {t.play.reset} ×
          </button>
        )}
      </div>
      {isError ? (
        <div className="notice warn" role="alert">
          {t.room.error}{" "}
          <button className="underline" onClick={() => void refetch()}>
            {t.room.retry}
          </button>
        </div>
      ) : isLoading ? (
        <div aria-busy="true" className="panel">
          …
        </div>
      ) : !rows.length ? (
        <p className="notice">{g.empty}</p>
      ) : (
        <div className="directory-layout" data-map={street.enabled}>
          {street.enabled && (
            <div className="directory-map">
              <StreetMap
                points={rows}
                selected={selected?.id ?? null}
                onPick={pick}
                onError={street.onError}
              />
              <div className="pin-info" aria-live="polite">
                {selected ? (
                  <>
                    <strong>{selected.label}</strong>
                    <small>{selected.org.families.map(familyLabel).join(" · ")}</small>
                  </>
                ) : (
                  g.select
                )}
              </div>
            </div>
          )}
          <ul className="org-list">
            {rows.map(({ org, id, symbol, color, distance }) => (
              <li key={id}>
                <button
                  className="org-card"
                  aria-expanded={selected?.id === id}
                  onClick={() => (selected?.id === id ? select(null) : pick(id))}
                >
                  <span className="org-symbol" style={{ background: color }}>
                    {symbol}
                  </span>
                  <span>
                    <b>
                      {t.live.orgType[org.type]} {loc && "· " + formatDistance(distance)}
                    </b>
                    <small>{org.areaLabel}</small>
                    <span className="family-list">
                      {org.families.map((f) => (
                        <span key={f}>{familyLabel(f)}</span>
                      ))}
                    </span>
                    {selected?.id === id && (
                      <small className="directory-position">
                        {g.approx} · {org.approxLat.toFixed(3)}°, {org.approxLon.toFixed(3)}°
                      </small>
                    )}
                  </span>
                  {selected?.id === id ? <X size={18} /> : <MapPin size={18} />}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </>
  );
}
