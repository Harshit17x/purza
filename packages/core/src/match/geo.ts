import type { Ring } from "@purza/shared";

/** Great-circle distance in metres. */
export function haversineM(
  a: { lat: number; lon: number },
  b: { lat: number; lon: number },
): number {
  const R = 6_371_000;
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLon = rad(b.lon - a.lon);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/**
 * Road distance estimate: straight line × 1.3 (typical detour factor for Indian city roads), rounded
 * to 100 m. Replaced by an OSRM route when OSRM_URL is configured (Phase 4).
 */
export const ROAD_FACTOR = 1.3;
export const roadDistanceM = (a: { lat: number; lon: number }, b: { lat: number; lon: number }) =>
  Math.round((haversineM(a, b) * ROAD_FACTOR) / 100) * 100;

/** Ring 1: ≤ 5 km by road and in the buyer's cluster. Ring 2: ≤ 25 km. Ring 3: everyone else. */
export const RING1_MAX_M = 5_000;
export const RING2_MAX_M = 25_000;

export function ringFor(distanceM: number, sameCluster: boolean): Ring {
  if (distanceM <= RING1_MAX_M && sameCluster) return 1;
  if (distanceM <= RING2_MAX_M) return 2;
  return 3;
}
