import { CHANNELS, PurzaEvent } from "@purza/shared";

/**
 * In-memory stand-in for Supabase Realtime broadcast. Same channel names, same envelope:
 * every event goes to "control-room", and request-scoped events also go to "request:{id}".
 * Every published event is validated against the contract, so mocks cannot drift from it.
 */

export type Listener = (event: PurzaEvent) => void;

export interface MockBus {
  subscribe(channel: string, listener: Listener): () => void;
  publish(event: PurzaEvent): void;
}

/** `beforeFanOut` runs first (the mock store uses it), so listeners always read up-to-date state. */
export function createBus(beforeFanOut?: (event: PurzaEvent) => void): MockBus {
  const listeners = new Map<string, Set<Listener>>();
  return {
    subscribe(channel, listener) {
      const set = listeners.get(channel) ?? new Set();
      set.add(listener);
      listeners.set(channel, set);
      return () => void set.delete(listener);
    },
    publish(event) {
      const valid = PurzaEvent.parse(event);
      beforeFanOut?.(valid);
      const channels = [
        CHANNELS.controlRoom,
        ...(valid.requestId ? [CHANNELS.request(valid.requestId)] : []),
      ];
      for (const ch of channels) for (const fn of [...(listeners.get(ch) ?? [])]) fn(valid);
    },
  };
}
