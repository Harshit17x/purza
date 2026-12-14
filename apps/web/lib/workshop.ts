import {
  buildCatalog,
  buildNormaliser,
  buildCanonicalMatcher,
  etaMinFor,
  rankCandidates,
  scoreOffers,
  tierFor,
  parseTable,
  readCsv,
  parseStockText,
  parseBrand,
  type OrgFacts,
} from "@purza/core";
import { z } from "zod";

const catalog = buildCatalog();
export const normaliser = buildNormaliser(catalog);
export const parser = { normaliser, canonical: buildCanonicalMatcher(catalog, normaliser) };
export const sample = "Part,Qty\nSKF 6205-2RS,1-2\nFenner A38 belt,6\n35x52x7 oil seal,8";
export function preview(source: string) {
  const { header, rows } = readCsv(source);
  return header.length &&
    rows.length &&
    header.some((c) => /item|qty|quantity|part|stock|desc|balance|मात्रा/i.test(c))
    ? parseTable(header, rows, normaliser).rows
    : parseStockText(source, normaliser);
}
export const clusters = {
  Hingna: [21.106, 79.009],
  Butibori: [20.933, 78.982],
  MIHAN: [21.052, 79.043],
} as const;
const part = z
  .string()
  .max(64)
  .refine((id) => !!normaliser.part(id));
const units = z.number().int().positive().max(999);
const price = z.number().int().positive().max(99999999);
const stock = z.object({
  part,
  brand: z.string().trim().max(40),
  qty: z.number().int().min(0).max(99999),
  price,
});
const request = z.object({
  part,
  brand: z.string().trim().max(40),
  qty: units,
  area: z.enum(["Hingna", "Butibori", "MIHAN"]),
  equivalent: z.boolean(),
  urgency: z.enum(["line_down", "today", "this_week"]),
});
export const command = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("publish"), items: z.array(stock).min(1).max(200) }),
  z.object({ kind: z.literal("search"), request }),
  z.object({ kind: z.literal("quote"), price, qty: units }),
  z.object({ kind: z.literal("decline") }),
  z.object({
    kind: z.literal("reserve"),
    shop: z.enum(["local", "network"]),
    mode: z.enum(["pickup", "rider"]),
    reviewed: z.boolean(),
  }),
  z.object({ kind: z.literal("handover"), code: z.string().regex(/^\d{6}$/) }),
  z.object({ kind: z.literal("close") }),
]);
export type Command = z.infer<typeof command>;
export type Item = z.infer<typeof stock>;
export type Search = z.infer<typeof request>;
export type Quote = {
  shop: "local" | "network";
  brand: string;
  price: number;
  distance: number;
  qty: number;
  at: number;
};
export type Order = {
  request: Search;
  created: number;
  offers: Quote[];
  declined: boolean;
  reservation?: { offer: Quote; mode: "pickup" | "rider"; code: string; at: number };
  delivered?: number;
};
export type Workspace = {
  inventory: Record<string, Item & { at: number }>;
  order?: Order;
  completed: number;
  revision: number;
};
export function fresh(): Workspace {
  return { inventory: {}, completed: 0, revision: 0 };
}
const known: Record<string, [string, number]> = {
  "6205-2RS": ["NBC", 36500],
  "6205-ZZ": ["SKF", 39000],
  A38: ["Fenner", 24500],
  "35x52x7": ["", 14500],
};
export function defaultPrice(id: string) {
  const p = normaliser.part(id);
  return p?.family === "v_belt" ? 23000 : p?.family === "oil_seal" ? 12500 : 42000;
}
export function itemFrom(text: string, qty: number): Item | null {
  const parsed = normaliser.parse(text);
  if (parsed.kind !== "match") return null;
  return {
    part: parsed.partId,
    brand: parseBrand(text) ?? "",
    qty,
    price: defaultPrice(parsed.partId),
  };
}
function fits(r: Search, b: string) {
  return !r.brand || r.equivalent || (!!b && tierFor(b, r.brand) === "exact");
}
export function leads(state: Workspace, r: Search, now: number) {
  const p = normaliser.part(r.part)!,
    [lat, lon] = clusters[r.area],
    item = state.inventory[r.part];
  const orgs: OrgFacts[] = [];
  function add(orgId: string, location: [number, number], at: number) {
    orgs.push({
      orgId,
      type: "dealer",
      areaLabel: "Hingna MIDC",
      clusterId: "Hingna",
      lat: location[0],
      lon: location[1],
      families: [p.family],
      stock: [
        {
          partLabel: p.designation,
          tier: "exact",
          source: "spreadsheet",
          confidence: 1,
          confirmedAt: new Date(at),
        },
      ],
      fleet: [],
      replies: { asked: 0, had: 0 },
      suppliedBefore: 0,
      recentTopSlots: 0,
    });
  }
  if (item && item.qty > 0 && fits(r, item.brand)) add("local", [21.111, 79.012], item.at);
  const alt = known[p.designation.replaceAll("×", "x").replaceAll("X", "x")];
  if (alt && r.qty <= 4 && fits(r, alt[0])) add("network", [21.13, 79.034], now - 86400000 * 4);
  const ranked = rankCandidates(orgs, {
    requestId: "workshop",
    family: p.family,
    clusterId: r.area,
    lat,
    lon,
    now: new Date(now),
  });
  return {
    local: ranked.find((c) => c.orgId === "local"),
    other: ranked.find((c) => c.orgId === "network"),
    alt,
  };
}
export const isAlternative = (q: Quote, r: Search) =>
  !!r.brand && (!q.brand || tierFor(q.brand, r.brand) !== "exact");
export function ordered(o: Order) {
  const scores = scoreOffers(
    o.offers.map((q) => ({
      id: q.shop,
      etaMin: etaMinFor(q.distance),
      pricePaise: q.price,
      trustScore: 0.9,
      tier: tierFor(q.brand, o.request.brand),
      replyMin: (q.at - o.created) / 60000,
    })),
  );
  return [...o.offers].sort(
    (a, b) =>
      Number(a.qty < o.request.qty) - Number(b.qty < o.request.qty) ||
      Number(isAlternative(a, o.request)) - Number(isAlternative(b, o.request)) ||
      scores.get(b.shop)! - scores.get(a.shop)!,
  );
}
export function transition(prev: Workspace, action: Command, now = Date.now()): Workspace {
  const a = command.parse(action),
    s = structuredClone(prev),
    o = s.order;
  s.revision++;
  if (o?.reservation && !o.delivered && a.kind !== "handover" && a.kind !== "close")
    throw Error("Complete or release the reservation first.");
  switch (a.kind) {
    case "publish": {
      if (new Set(a.items.map((i) => i.part)).size !== a.items.length)
        throw Error("Combine duplicate part rows before publishing.");
      for (const item of a.items) s.inventory[item.part] = { ...item, at: now };
      if (o && !o.delivered && a.items.some((i) => i.part === o.request.part)) {
        o.offers = o.offers.filter((q) => q.shop !== "local");
        o.declined = false;
      }
      break;
    }
    case "search": {
      const r = a.request,
        { alt, other } = leads(s, r, now);
      const offers: Quote[] =
        alt && other
          ? [
              {
                shop: "network",
                price: alt[1],
                brand: alt[0],
                qty: r.qty,
                at: now,
                distance: other.distanceM,
              },
            ]
          : [];
      s.order = { request: r, created: now, offers, declined: false };
      break;
    }
    case "quote":
    case "decline": {
      if (!o || o.reservation) throw Error("No open request.");
      const item = s.inventory[o.request.part],
        candidate = leads(s, o.request, now).local;
      if (!item || !candidate) throw Error("Publish this variant first.");
      o.offers = o.offers.filter((q) => q.shop !== "local");
      o.declined = a.kind === "decline";
      if (a.kind === "quote") {
        if (a.qty > item.qty || a.qty > o.request.qty) throw Error("Check the available quantity.");
        o.offers.push({
          shop: "local",
          brand: item.brand,
          qty: a.qty,
          price: a.price,
          distance: candidate.distanceM,
          at: now,
        });
      }
      break;
    }
    case "reserve": {
      const offer = o?.offers.find((q) => q.shop === a.shop);
      if (!o || !offer || offer.qty !== o.request.qty || !fits(o.request, offer.brand))
        throw Error("A full matching quote is required.");
      if (isAlternative(offer, o.request) && !a.reviewed)
        throw Error("Review the alternative brand first.");
      if (a.shop === "local" && (s.inventory[o.request.part]?.qty ?? 0) < offer.qty)
        throw Error("Stock changed.");
      const code = String(100000 + (crypto.getRandomValues(new Uint32Array(1))[0]! % 900000));
      o.reservation = { offer, mode: a.mode, at: now, code };
      break;
    }
    case "handover": {
      if (!o?.reservation || o.delivered) throw Error("No pending handover.");
      if (a.code !== o.reservation.code)
        throw Error("Incorrect code. Check the buyer’s six digits.");
      if (o.reservation.offer.shop === "local") s.inventory[o.request.part]!.qty -= o.request.qty;
      o.delivered = now;
      s.completed++;
      break;
    }
    case "close":
      delete s.order;
      break;
  }
  return s;
}
