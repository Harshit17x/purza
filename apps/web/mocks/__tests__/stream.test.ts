import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CHANNELS, PurzaEvent, RequestState } from "@purza/shared";
import { HINGNA_OFFERS_STATE } from "../fixtures";
import { buildHingnaBearing, HINGNA_OFFERS_SNAPSHOT_MS } from "../scenarios/hingna-bearing";
import { stateAt } from "../scenarios/timeline";
import { mockStream } from "../stream";

const { full, search } = buildHingnaBearing();
const types = full.map((e) => e.event.type);

describe("hingna-bearing timeline", () => {
  it("is valid against the contract and sorted by time", () => {
    for (const { event } of full) PurzaEvent.parse(event);
    const times = full.map((e) => e.atMs);
    expect(times).toEqual([...times].sort((a, b) => a - b));
  });

  it("covers every event type and finishes under 90 s", () => {
    expect(new Set(types)).toEqual(new Set(PurzaEvent.options.map((o) => o.shape.type.value)));
    expect(types[0]).toBe("request.created");
    expect(full.at(-1)!.atMs).toBeLessThan(90_000);
    expect(stateAt(full).request.status).toBe("done");
    expect(stateAt(full).fulfilment?.status).toBe("delivered");
  });

  it("walks the request through the state machine in order", () => {
    const statuses = full
      .map((e) => e.event)
      .filter((e) => e.type.startsWith("request."))
      .map((e) => (e.payload as { status: string }).status);
    expect(statuses).toEqual(["parsing", "searching", "offers", "accepted", "fulfilling", "done"]);
  });

  it("pings before replies, and replies before offers", () => {
    const firstAt = (type: string, orgId: string) =>
      full.findIndex(
        (e) => e.event.type === type && (e.event.payload as { orgId?: string }).orgId === orgId,
      );
    for (const { event } of full.filter((e) => e.event.type === "offer.created")) {
      const orgId = (event.payload as { orgId: string }).orgId;
      expect(firstAt("candidate.pinged", orgId)).toBeLessThan(firstAt("candidate.replied", orgId));
      expect(firstAt("candidate.replied", orgId)).toBeLessThan(firstAt("offer.created", orgId));
    }
  });

  it("escalates rings with matching counts, and only while fewer than 2 offers exist", () => {
    for (const { atMs, event } of full.filter((e) => e.event.type === "ring.escalated")) {
      if (event.type !== "ring.escalated") continue;
      const pinged = full.filter(
        (e) =>
          e.event.type === "candidate.pinged" &&
          (e.event.payload as { ring: number }).ring === event.payload.ring,
      );
      expect(pinged).toHaveLength(event.payload.candidatesAdded);
      expect(
        full.filter((e) => e.atMs < atMs && e.event.type === "offer.created").length,
      ).toBeLessThan(2);
    }
    const secondOffer = full.filter((e) => e.event.type === "offer.created")[1]!.atMs;
    expect(full.some((e) => e.event.type === "candidate.pinged" && e.atMs > secondOffer)).toBe(
      false,
    );
  });

  it("produces the HINGNA_OFFERS_STATE fixture at the snapshot time", () => {
    expect(stateAt(search, HINGNA_OFFERS_SNAPSHOT_MS)).toEqual(HINGNA_OFFERS_STATE);
    expect(HINGNA_OFFERS_STATE.request.status).toBe("offers");
  });
});

describe("mockStream", () => {
  const NOW = Date.parse("2026-12-20T10:00:00Z");
  beforeEach(() => {
    vi.useFakeTimers({ now: NOW });
    mockStream.reset();
  });
  afterEach(() => {
    mockStream.reset();
    vi.useRealTimers();
  });

  it("emits the full demo sequence in under 90 s on both channels", () => {
    const room: PurzaEvent[] = [];
    mockStream.subscribe(CHANNELS.controlRoom, (e) => room.push(e));
    const run = mockStream.runScenario("hingna-bearing")!;
    const scoped: PurzaEvent[] = [];
    mockStream.subscribe(CHANNELS.request(run.requestId!), (e) => scoped.push(e));

    expect(run.durationMs).toBeLessThan(90_000);
    vi.advanceTimersByTime(89_999);
    expect(room).toHaveLength(full.length);
    expect(room.map((e) => e.type)).toEqual(types);
    expect(scoped.length).toBe(full.filter((e) => e.event.requestId).length - 1); // minus request.created (sync, before subscribe)
    const final = RequestState.parse(mockStream.db.states.get(run.requestId!));
    expect(final.request.status).toBe("done");
  });

  it("moves timestamps to wall-clock time", () => {
    const seen: PurzaEvent[] = [];
    mockStream.subscribe(CHANNELS.controlRoom, (e) => seen.push(e));
    mockStream.runScenario("hingna-bearing");
    vi.advanceTimersByTime(15_000);
    expect(seen[0]!.ts).toBe(new Date(NOW).toISOString());
    expect(Date.parse(seen.at(-1)!.ts)).toBeLessThanOrEqual(Date.now());
    const created = seen[0]!;
    if (created.type === "request.created")
      expect(created.payload.createdAt).toBe(new Date(NOW).toISOString());
  });

  it("plays faster with speed and stops on reset", () => {
    const seen: PurzaEvent[] = [];
    mockStream.subscribe(CHANNELS.controlRoom, (e) => seen.push(e));
    const run = mockStream.runScenario("hingna-bearing", { speed: 4 })!;
    expect(run.durationMs).toBe(Math.round(full.at(-1)!.atMs / 4));
    vi.advanceTimersByTime(5_000);
    const before = seen.length;
    mockStream.reset();
    vi.advanceTimersByTime(60_000);
    expect(seen.length).toBe(before);
    expect(before).toBeLessThan(full.length);
  });

  it("returns null for scenarios not in mocks v1", () => {
    expect(mockStream.runScenario("ledger-ingest")).toBeNull();
  });
});
