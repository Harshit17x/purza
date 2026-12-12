import type { OrgDirectoryEntry, OrgRevealed, OrgType, PartFamily } from "@purza/shared";

/**
 * 40 DEMO organisations around Hingna MIDC, Butibori MIDC, MIHAN SEZ, Nagpur city (Ring 2, no cluster)
 * and Vidarbha towns (Ring 3). None of them is real: every entry has isDemo = true, and names are
 * generated as "Demo …". Coordinates are approximate area positions, not addresses.
 */

type Row = [
  nn: number,
  type: OrgType,
  clusterId: string | null,
  areaLabel: string,
  lat: number,
  lon: number,
  families: PartFamily[],
  trust: number,
  fills: number,
  gstVerified: boolean,
];

const H = "hingna_midc";
const B = "butibori_midc";
const M = "mihan_sez";

// prettier-ignore
const ROWS: Row[] = [
  [1, "factory", H, "Hingna MIDC, Sector B", 21.1015, 78.964, ["ball_bearing", "v_belt", "oil_seal"], 0.82, 4, true],
  [2, "dealer", H, "Hingna MIDC, Sector C", 21.099, 78.969, ["ball_bearing", "roller_bearing", "oil_seal"], 0.94, 12, true],
  [3, "factory", H, "Hingna MIDC, Sector A", 21.106, 78.956, ["ball_bearing", "v_belt"], 0.88, 7, true],
  [4, "repair_shop", H, "Hingna MIDC, Wanadongri Road", 21.095, 78.975, ["ball_bearing", "v_belt", "contactor"], 0.71, 5, false],
  [5, "dealer", H, "Hingna MIDC, Sector D", 21.092, 78.958, ["ball_bearing", "v_belt", "timing_belt"], 0.86, 9, true],
  [6, "factory", H, "Hingna MIDC, Sector A", 21.11, 78.95, ["ball_bearing", "prox_sensor"], 0.77, 2, true],
  [7, "repair_shop", H, "Hingna MIDC, Digdoh", 21.089, 78.98, ["ball_bearing", "oil_seal", "o_ring"], 0.68, 3, false],
  [8, "dealer", H, "Hingna MIDC, Sector B", 21.103, 78.97, ["prox_sensor", "solenoid_valve", "contactor"], 0.9, 11, true],
  [9, "dealer", H, "Hingna MIDC, Wanadongri Road", 21.097, 78.982, ["v_belt", "timing_belt"], 0.84, 8, true],
  [10, "factory", H, "Hingna MIDC, Sector C", 21.1, 78.962, ["v_belt", "oil_seal"], 0.79, 3, true],
  [11, "factory", H, "Hingna MIDC, Sector D", 21.0905, 78.9555, ["roller_bearing", "oil_seal", "o_ring"], 0.74, 1, true],
  [12, "repair_shop", H, "Hingna MIDC, Sector B", 21.105, 78.968, ["prox_sensor", "contactor", "solenoid_valve"], 0.66, 2, false],
  [13, "factory", H, "Hingna MIDC, Digdoh", 21.087, 78.972, ["ball_bearing", "v_belt"], 0.8, 4, true],
  [14, "dealer", H, "Hingna MIDC, Sector A", 21.108, 78.959, ["oil_seal", "o_ring"], 0.87, 10, true],
  [15, "factory", H, "Hingna MIDC, Sector C", 21.098, 78.966, ["prox_sensor", "solenoid_valve"], 0.76, 2, true],
  [16, "repair_shop", H, "Hingna MIDC, Sector D", 21.0935, 78.961, ["v_belt", "ball_bearing"], 0.7, 4, false],
  [17, "runner", H, "Hingna MIDC, Sector B", 21.102, 78.9655, [], 0.9, 15, false],
  [18, "runner", H, "Hingna MIDC, Wanadongri Road", 21.096, 78.979, [], 0.85, 9, false],
  [19, "factory", B, "Butibori MIDC, Phase I", 20.935, 78.945, ["ball_bearing", "oil_seal"], 0.78, 3, true],
  [20, "factory", B, "Butibori MIDC, Phase II", 20.928, 78.938, ["v_belt", "oil_seal"], 0.75, 2, true],
  [21, "dealer", B, "Butibori MIDC, Phase I", 20.94, 78.95, ["ball_bearing", "oil_seal", "o_ring"], 0.89, 9, true],
  [22, "dealer", B, "Butibori MIDC, Phase II", 20.931, 78.952, ["v_belt", "timing_belt", "contactor"], 0.83, 6, true],
  [23, "repair_shop", B, "Butibori MIDC, Phase I", 20.937, 78.942, ["oil_seal", "ball_bearing"], 0.69, 3, false],
  [24, "factory", B, "Butibori MIDC, Phase II", 20.925, 78.946, ["roller_bearing", "prox_sensor"], 0.73, 1, true],
  [25, "factory", B, "Butibori MIDC, Phase I", 20.942, 78.94, ["solenoid_valve", "o_ring", "oil_seal"], 0.72, 0, true],
  [26, "runner", B, "Butibori MIDC, Phase I", 20.936, 78.948, [], 0.88, 7, false],
  [27, "dealer", M, "MIHAN SEZ, Block A", 21.062, 79.04, ["ball_bearing", "roller_bearing"], 0.8, 6, true],
  [28, "factory", M, "MIHAN SEZ, Block B", 21.068, 79.035, ["v_belt", "prox_sensor"], 0.85, 5, true],
  [29, "dealer", M, "MIHAN SEZ, Block B", 21.065, 79.045, ["v_belt", "timing_belt", "oil_seal"], 0.91, 13, true],
  [30, "factory", M, "MIHAN SEZ, Block A", 21.058, 79.03, ["ball_bearing", "contactor"], 0.77, 2, true],
  [31, "repair_shop", M, "MIHAN SEZ, Block C", 21.055, 79.042, ["prox_sensor", "contactor"], 0.7, 2, false],
  [32, "factory", M, "MIHAN SEZ, Block C", 21.071, 79.028, ["o_ring", "solenoid_valve"], 0.74, 1, true],
  [33, "dealer", M, "MIHAN SEZ, Block A", 21.06, 79.038, ["prox_sensor", "solenoid_valve"], 0.86, 7, true],
  [34, "dealer", null, "Nagpur, Itwari market", 21.152, 79.112, ["ball_bearing", "v_belt", "oil_seal"], 0.9, 14, true],
  [35, "dealer", null, "Nagpur, Wardhaman Nagar", 21.15, 79.13, ["prox_sensor", "contactor", "solenoid_valve"], 0.87, 8, true],
  [36, "repair_shop", null, "Nagpur, Central Avenue", 21.15, 79.095, ["ball_bearing", "v_belt"], 0.72, 4, false],
  [37, "dealer", null, "Nagpur, Itwari market", 21.154, 79.11, ["oil_seal", "o_ring", "timing_belt"], 0.85, 6, true],
  [38, "dealer", null, "Wardha, MIDC", 20.745, 78.6, ["ball_bearing", "prox_sensor"], 0.8, 3, true],
  [39, "dealer", null, "Chandrapur, MIDC", 19.96, 79.297, ["prox_sensor", "contactor"], 0.78, 2, true],
  [40, "dealer", null, "Amravati, MIDC", 20.933, 77.757, ["ball_bearing", "v_belt", "prox_sensor"], 0.82, 4, true],
];

export const orgId = (nn: number) => `org_demo_${String(nn).padStart(2, "0")}`;

export const ORGS: OrgDirectoryEntry[] = ROWS.map(
  ([nn, type, clusterId, areaLabel, lat, lon, families, score, fills, gstVerified]) => ({
    id: orgId(nn),
    type,
    clusterId,
    areaLabel,
    approxLat: lat,
    approxLon: lon,
    families,
    trust: { score, fills, gstVerified },
    isDemo: true,
  }),
);

export function getOrg(id: string): OrgDirectoryEntry {
  const org = ORGS.find((o) => o.id === id);
  if (!org) throw new Error(`fixture org ${id} does not exist`);
  return org;
}

const TYPE_LABEL: Record<OrgType, string> = {
  factory: "Engineering Works",
  dealer: "Bearing & Belt Traders",
  repair_shop: "Motor Rewinding & Repairs",
  runner: "Rider",
};

/** What the buyer sees after accepting. Obviously demo; never a real business or phone number. */
export function revealedFor(id: string): OrgRevealed {
  const org = getOrg(id);
  const nn = id.slice(-2);
  return {
    name: `Demo ${TYPE_LABEL[org.type]} ${nn}`,
    addressLabel: `Plot D-${nn}, ${org.areaLabel}`,
    contactVia: "sim",
  };
}
