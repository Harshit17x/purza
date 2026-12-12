import { describe, expect, it } from "vitest";
import { CHANNELS, type PurzaEvent } from "@purza/shared";
import { HINGNA_OFFERS_STATE } from "@/mocks/fixtures";
import { mockStream } from "@/mocks/stream";
import { applyControlRoomListEvent, reduceRequestState, subscribePurzaChannel } from "../stream";
import { formatDistance, formatElapsedMs, formatIstTime, formatPaise } from "../format";

describe("client formatting helpers", () => {
  it("formats paise in INR", () => {
    expect(formatPaise(38_000)).toBe("₹380");
    expect(formatPaise(4_000_000)).toBe("₹40,000");
    expect(formatPaise(1050)).toBe("₹10.50");
  });

  it("formats metres and elapsed stopwatch durations", () => {
    expect(formatDistance(850)).toBe("850 m");
    expect(formatDistance(3100)).toBe("3.1 km");
    expect(formatDistance(999.6)).toBe("1.0 km");
    expect(formatDistance(9_980)).toBe("10 km");
    expect(formatElapsedMs(412_000)).toBe("06:52");
    expect(formatElapsedMs(3_723_000)).toBe("1:02:03");
  });

  it("formats UTC ISO timestamps in IST", () => {
    expect(formatIstTime("2026-12-15T04:30:00Z")).toBe("10:00 IST");
  });
});

describe("client stream reducer", () => {
  it("folds request, candidate, and offer events cleanly", () => {
    const req = HINGNA_OFFERS_STATE.request;
    const created: PurzaEvent = {
      type: "request.created",
      ts: req.createdAt,
      requestId: req.id,
      payload: { ...req, parsed: null, status: "parsing" },
    };
    const initial = reduceRequestState(undefined, created);
    expect(initial?.request.status).toBe("parsing");

    const parsed: PurzaEvent = {
      type: "request.parsed",
      ts: req.createdAt,
      requestId: req.id,
      payload: req,
    };
    const afterParsed = reduceRequestState(initial, parsed);
    expect(afterParsed?.request.parsed?.designation).toBe("6205-2RS");

    const list = applyControlRoomListEvent([], created);
    expect(list).toHaveLength(1);
    expect(applyControlRoomListEvent(list, parsed)[0]?.status).toBe(req.status);
  });

  it("ignores unknown event types safely and receives mockStream broadcasts", async () => {
    const req = HINGNA_OFFERS_STATE.request;
    const unknownEvent = {
      type: "future.event",
      ts: "2026-12-15T05:00:00Z",
      requestId: req.id,
      payload: {},
    } as unknown as PurzaEvent;
    expect(reduceRequestState(HINGNA_OFFERS_STATE, unknownEvent)).toBe(HINGNA_OFFERS_STATE);
    expect(applyControlRoomListEvent([req], unknownEvent)).toEqual([req]);

    const prev = process.env.NEXT_PUBLIC_USE_MOCKS;
    process.env.NEXT_PUBLIC_USE_MOCKS = "1";
    const seen: PurzaEvent[] = [];
    const off = subscribePurzaChannel(CHANNELS.controlRoom, (e) => seen.push(e));
    // The mock stream is imported on demand; let that import settle.
    await new Promise((r) => setTimeout(r, 0));
    mockStream.publish({
      type: "ring.escalated",
      ts: "2026-12-15T05:00:00Z",
      requestId: req.id,
      payload: { requestId: req.id, ring: 2, candidatesAdded: 4 },
    });
    expect(seen).toHaveLength(1);
    expect(seen[0]?.type).toBe("ring.escalated");
    off();
    mockStream.reset();
    process.env.NEXT_PUBLIC_USE_MOCKS = prev;
  });
});
