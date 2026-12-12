import type { Cluster, Ring, TrackPoint } from "@purza/shared";

/**
 * Geography helpers for mocks. Distances are straight-line × ROAD_FACTOR, an approximation
 * for fixtures only: the real matcher uses OSRM road distance.
 */

export const CLUSTERS: Cluster[] = [
  { id: "hingna_midc", name: "Hingna MIDC", centroid: { lat: 21.1, lon: 78.966 } },
  { id: "butibori_midc", name: "Butibori MIDC", centroid: { lat: 20.934, lon: 78.945 } },
  { id: "mihan_sez", name: "MIHAN SEZ", centroid: { lat: 21.063, lon: 79.037 } },
];

export const ROAD_FACTOR = 1.3;

export interface LatLon {
  lat: number;
  lon: number;
}

export function haversineM(a: LatLon, b: LatLon): number {
  const R = 6_371_000;
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLon = rad(b.lon - a.lon);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** Rounded to 100 m, as the UI shows it. */
export function roadDistanceM(a: LatLon, b: LatLon): number {
  return Math.round((haversineM(a, b) * ROAD_FACTOR) / 100) * 100;
}

/** Ring 1: same cluster and ≤ 5 km. Ring 2: ≤ 25 km. Ring 3: everything else. */
export function ringFor(
  buyerClusterId: string,
  orgClusterId: string | null,
  distanceM: number,
): Ring {
  if (orgClusterId === buyerClusterId && distanceM <= 5_000) return 1;
  if (distanceM <= 25_000) return 2;
  return 3;
}

/** pHas = 1 − Π(1 − wᵢ), rounded to 2 dp. */
export function noisyOr(weights: number[]): number {
  const miss = weights.reduce((p, w) => p * (1 - w), 1);
  return Math.round((1 - miss) * 100) / 100;
}

/** ISO timestamp `ms` after `t0`. */
export function at(t0: string, ms: number): string {
  return new Date(Date.parse(t0) + ms).toISOString();
}

/** `n` points from `from` to `to`, one every `stepMs`, with a gentle bend so it reads as a road. */
export function buildTrack(
  from: LatLon,
  to: LatLon,
  n: number,
  t0: string,
  stepMs: number,
): TrackPoint[] {
  const round = (x: number) => Math.round(x * 1e5) / 1e5;
  return Array.from({ length: n }, (_, i) => {
    const f = n === 1 ? 1 : i / (n - 1);
    const bend = Math.sin(f * Math.PI) * 0.0015;
    return {
      lat: round(from.lat + (to.lat - from.lat) * f + bend),
      lon: round(from.lon + (to.lon - from.lon) * f - bend),
      at: at(t0, i * stepMs),
    };
  });
}
