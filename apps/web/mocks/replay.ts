import type { PurzaEvent } from "@purza/shared";
import type { TimelineEntry } from "./scenarios/timeline";

/** Injected so tests can drive time (vi.useFakeTimers works with the default too). */
export interface Scheduler {
  now(): number;
  setTimeout(fn: () => void, ms: number): unknown;
  clearTimeout(handle: unknown): void;
}

export const realScheduler: Scheduler = {
  now: () => Date.now(),
  setTimeout: (fn, ms) => globalThis.setTimeout(fn, ms),
  clearTimeout: (h) => globalThis.clearTimeout(h as ReturnType<typeof setTimeout>),
};

const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z$/;

/**
 * Moves every timestamp in `value` from scenario time (relative to `t0`) to wall-clock time
 * (relative to `startedAtMs`), scaled by `speed`, so stopwatches and "x min ago" labels read live.
 */
export function retime<T>(value: T, t0: string, startedAtMs: number, speed: number): T {
  const base = Date.parse(t0);
  const walk = (v: unknown): unknown => {
    if (typeof v === "string" && ISO.test(v)) {
      return new Date(startedAtMs + (Date.parse(v) - base) / speed).toISOString();
    }
    if (Array.isArray(v)) return v.map(walk);
    if (v && typeof v === "object")
      return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, walk(x)]));
    return v;
  };
  return walk(value) as T;
}

export interface Replay {
  startedAt: string;
  /** Wall-clock duration at this speed. */
  durationMs: number;
  stop(): void;
  /** Resolves after the last event, or immediately on stop(). */
  done: Promise<void>;
}

/** Emits each entry at atMs / speed. Entries at 0 ms are emitted synchronously. */
export function replay(
  timeline: TimelineEntry[],
  opts: { publish: (e: PurzaEvent) => void; t0: string; speed?: number; scheduler?: Scheduler },
): Replay {
  const speed = opts.speed ?? 1;
  const scheduler = opts.scheduler ?? realScheduler;
  const startedAtMs = scheduler.now();
  const handles: unknown[] = [];
  let finish!: () => void;
  const done = new Promise<void>((r) => (finish = r));
  const durationMs = Math.round((timeline.at(-1)?.atMs ?? 0) / speed);

  let remaining = timeline.length;
  const emit = (e: PurzaEvent) => {
    opts.publish(retime(e, opts.t0, startedAtMs, speed));
    if (--remaining === 0) finish();
  };
  if (remaining === 0) finish();
  for (const { atMs, event } of timeline) {
    const delay = atMs / speed;
    if (delay <= 0) emit(event);
    else handles.push(scheduler.setTimeout(() => emit(event), delay));
  }
  return {
    startedAt: new Date(startedAtMs).toISOString(),
    durationMs,
    stop() {
      handles.forEach((h) => scheduler.clearTimeout(h));
      finish();
    },
    done,
  };
}
