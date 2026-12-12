import type { EventOf, PurzaEvent, PurzaEventType, RequestState } from "@purza/shared";
import { at } from "../fixtures/geo";
import { reduceRequestState } from "../reducer";

/** One step of a scripted scenario: emit `event` at `atMs` after the scenario starts (scenario time). */
export interface TimelineEntry {
  atMs: number;
  event: PurzaEvent;
}

export function entry<T extends PurzaEventType>(
  t0: string,
  atMs: number,
  type: T,
  requestId: EventOf<T>["requestId"],
  payload: EventOf<T>["payload"],
): TimelineEntry {
  return { atMs, event: { type, ts: at(t0, atMs), requestId, payload } as PurzaEvent };
}

/** Stable sort by time; entries at the same ms keep their authoring order. */
export const sortTimeline = (entries: TimelineEntry[]) =>
  entries
    .map((e, i) => ({ e, i }))
    .sort((a, b) => a.e.atMs - b.e.atMs || a.i - b.i)
    .map(({ e }) => e);

/** The request state after replaying `entries` up to and including `untilMs`. */
export function stateAt(entries: TimelineEntry[], untilMs = Infinity): RequestState {
  let state: RequestState | undefined;
  for (const { atMs, event } of entries)
    if (atMs <= untilMs) state = reduceRequestState(state, event);
  if (!state) throw new Error("timeline has no request.created before untilMs");
  return state;
}
