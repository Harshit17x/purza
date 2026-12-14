import { describe, expect, it } from "vitest";
import {
  fresh,
  transition,
  preview,
  sample,
  itemFrom,
  leads,
  ordered,
  type Search,
} from "./workshop";
const item = itemFrom("SKF 6205-2RS", 4)!;
const request: Search = {
  part: item.part,
  brand: "SKF",
  area: "Hingna",
  qty: 2,
  equivalent: true,
  urgency: "line_down",
};
const publish = () => transition(fresh(), { kind: "publish", items: [item] });
const search = () => transition(publish(), { kind: "search", request });
const quote = () => transition(search(), { kind: "quote", qty: 2, price: 42050 });
const reserve = { kind: "reserve", shop: "local", mode: "pickup", reviewed: false } as const;
describe("interactive workshop", () => {
  it("reviews uncertain rows", () => {
    const rows = preview(sample);
    expect(rows.map((r) => r.qty)).toEqual([null, 6, 8]);
    expect(rows.every((r) => r.partGuess?.canonicalPartId)).toBe(true);
    expect(rows[0]!.needsReview).toBe(true);
  });
  it("adds a local candidate only after publishing", () => {
    expect(leads(fresh(), request, Date.now()).local).toBeUndefined();
    expect(
      leads(publish(), request, Date.now()).local?.reasons.some((r) => r.signal === "fresh_stock"),
    ).toBe(true);
  });
  it("reserves across steps and decrements exactly once", () => {
    const s = quote();
    expect(ordered(s.order!)[0]!.shop).toBe("local");
    const held = transition(s, reserve);
    expect(held.inventory[item.part]?.qty).toBe(4);
    expect(() => transition(held, reserve)).toThrow();
    expect(() => transition(held, { kind: "handover", code: "000000" })).toThrow();
    const verify = { kind: "handover", code: held.order!.reservation!.code } as const;
    const done = transition(held, verify);
    expect(done.inventory[item.part]?.qty).toBe(2);
    expect(done.completed).toBe(1);
    expect(() => transition(done, verify)).toThrow();
    expect(transition(held, { kind: "close" }).inventory[item.part]?.qty).toBe(4);
  });
  it("requires explicit review of alternatives, rejects partial quotes and honours brand constraints", () => {
    const s = transition(search(), { kind: "quote", price: 39900, qty: 1 });
    expect(() => transition(s, reserve)).toThrow();
    expect(() => transition(s, { ...reserve, shop: "network" })).toThrow();
    expect(
      transition(s, { ...reserve, shop: "network", reviewed: true }).order?.reservation,
    ).toBeDefined();
    expect(
      transition(fresh(), { kind: "search", request: { ...request, equivalent: false } }).order
        ?.offers,
    ).toHaveLength(0);
  });
  it("never confirms an unspecified brand as a requested brand", () => {
    const unbranded = transition(fresh(), { kind: "publish", items: [{ ...item, brand: "" }] });
    expect(leads(unbranded, { ...request, equivalent: false }, Date.now()).local).toBeUndefined();
    const open = transition(unbranded, { kind: "search", request });
    const offer = transition(open, { kind: "quote", price: 42000, qty: 2 });
    expect(() => transition(offer, reserve)).toThrow(/Review/);
  });
  it("prevents reserving stale offers after a stock update", () => {
    const updated = transition(quote(), { kind: "publish", items: [{ ...item, qty: 0 }] });
    expect(() => transition(updated, reserve)).toThrow();
  });
});
