"use client";

import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { useEffect, useRef, useState } from "react";
import { Maximize } from "lucide-react";
import { useLocale } from "@/lib/client/locale-provider";

export type MapPoint = {
  id: string;
  lat: number;
  lon: number;
  label: string;
  symbol: string;
  color: string;
};

type Props = {
  points: MapPoint[];
  selected: string | null;
  onPick: (id: string) => void;
  onError: () => void;
};

const key = process.env.NEXT_PUBLIC_MAP_TILES_KEY?.trim();
const position = (p: MapPoint): L.LatLngTuple => [p.lat, p.lon];

function fit(map: L.Map, points: MapPoint[]) {
  // Leaflet caches getSize(), even when a mobile tab is initially hidden.
  // Check the actual container before Leaflet reads its dimensions for the first time.
  const el = map.getContainer();
  if (!points.length || !el.clientWidth || !el.clientHeight) return;
  map.fitBounds(L.latLngBounds(points.map(position)), {
    padding: [32, 42],
    maxZoom: 14,
    animate: false,
  });
}

/** Load Leaflet on the client. Keep the camera steady across polling and status changes. */
export default function StreetMap({ points, selected, onPick, onError }: Props) {
  const { t } = useLocale();
  const root = useRef<HTMLDivElement>(null);
  const [map, setMap] = useState<L.Map | null>(null);
  const latest = useRef({ points, onError, onPick });
  useEffect(() => {
    latest.current = { points, onError, onPick };
  });
  const locations = points.map((p) => [p.id, p.lat, p.lon].join("/")).join("|");
  const markers = points.map((p) => [p.id, p.label, p.symbol, p.color].join("/")).join("|");
  useEffect(() => {
    if (!key || !root.current) return;
    const el = root.current;
    const instance = L.map(el, {
      attributionControl: false,
      scrollWheelZoom: false,
      minZoom: 2,
      maxZoom: 18,
      zoomAnimation: false,
    });
    let active = true;
    const fail = () => {
      if (active) latest.current.onError();
    };
    let timeout: number | undefined;
    L.tileLayer(
      "https://api.maptiler.com/maps/streets-v4/256/{z}/{x}/{y}.png?key=" + encodeURIComponent(key),
      {
        crossOrigin: true,
        maxZoom: 18,
      },
    )
      .on("tileerror", fail)
      .on("loading", () => {
        window.clearTimeout(timeout);
        timeout = window.setTimeout(fail, 10000);
      })
      .on("load", () => window.clearTimeout(timeout))
      .addTo(instance);
    const ro = new ResizeObserver(() => {
      if (el.clientHeight && el.clientWidth) {
        instance.invalidateSize({ pan: false });
        fit(instance, latest.current.points);
      }
    });
    ro.observe(el);
    setMap(instance);
    return () => {
      active = false;
      window.clearTimeout(timeout);
      ro.disconnect();
      instance.remove();
    };
  }, []);
  useEffect(() => {
    if (map) fit(map, latest.current.points);
  }, [map, locations]);
  useEffect(() => {
    if (!map) return;
    const layer = L.layerGroup().addTo(map);
    for (const point of latest.current.points) {
      const node = document.createElement("span");
      node.className = "map-pin" + (point.id === selected ? " active" : "");
      node.style.backgroundColor = point.color;
      node.textContent = point.symbol;
      const marker = L.marker(position(point), {
        icon: L.divIcon({ html: node, className: "purza-marker", iconSize: [32, 32] }),
        title: point.label,
        alt: point.label,
        riseOnHover: true,
        zIndexOffset: point.id === selected ? 1000 : 0,
      })
        .on("click", () => latest.current.onPick(point.id))
        .addTo(layer);
      marker.getElement()?.setAttribute("aria-label", point.label);
    }
    return () => {
      layer.remove();
    };
  }, [map, locations, markers, selected]);
  useEffect(() => {
    const point = latest.current.points.find((p) => p.id === selected);
    if (point && map?.getContainer().clientWidth)
      map.setView(position(point), Math.max(14, map.getZoom()), { animate: false });
  }, [map, selected]);
  return (
    <div className="street-view">
      <div ref={root} className="street-canvas" role="region" aria-label={t.geo.street} />
      <button
        className="fit-map"
        aria-label={t.geo.fit}
        title={t.geo.fit}
        onClick={() => map && fit(map, points)}
      >
        <Maximize size={18} />
      </button>
      <div className="map-credits">
        <a href="https://www.maptiler.com/" target="_blank" rel="noreferrer" aria-label="MapTiler">
          <span className="provider-logo" />
        </a>
        <span>
          <a href="https://www.maptiler.com/copyright/" target="_blank" rel="noreferrer">
            © MapTiler
          </a>{" "}
          <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">
            © OpenStreetMap contributors
          </a>
        </span>
      </div>
    </div>
  );
}
