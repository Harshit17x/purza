import type {
  CreateRequestBody,
  FulfilmentMode,
  RawInput,
  SimRunResponse,
  SimScenarioId,
} from "@purza/shared";
import { createBus, type Listener } from "./bus";
import { realScheduler, replay, type Replay, type Scheduler } from "./replay";
import { buildFulfilPhase } from "./scenarios/fulfil";
import { buildHingnaBearing } from "./scenarios/hingna-bearing";
import { applyEvent, nextId, seedDb, type MockDb } from "./store";

/**
 * The mock realtime emitter. Antigravity builds against this until Supabase Realtime is live:
 *
 *   const off = mockStream.subscribe("control-room", (event) => ...);   // or CHANNELS.request(id)
 *   mockStream.runScenario("hingna-bearing");                           // ~80 s at speed 1
 *
 * The MSW handlers share this store, so GET /api/requests/:id always matches what was emitted.
 */

let db: MockDb = seedDb();
const bus = createBus((event) => applyEvent(db, event));
const runs = new Map<string, { requestId: string | null; replay: Replay }>();
let scheduler: Scheduler | undefined;

export const MOCK_SCENARIOS: readonly SimScenarioId[] = ["hingna-bearing"];

function track(runId: string, requestId: string | null, r: Replay) {
  runs.set(runId, { requestId, replay: r });
  void r.done.then(() => runs.get(runId)?.replay === r && runs.delete(runId));
}

function stopRunsFor(requestId: string) {
  for (const [id, run] of runs) {
    if (run.requestId === requestId) {
      run.replay.stop();
      runs.delete(id);
    }
  }
}

export const mockStream = {
  subscribe(channel: string, listener: Listener): () => void {
    return bus.subscribe(channel, listener);
  },

  /** Starts a scripted scenario. Returns null for scenarios not in mocks v1. */
  runScenario(
    scenario: SimScenarioId,
    opts: {
      speed?: number;
      requestId?: string;
      raw?: RawInput;
      buyerOrgId?: string;
      location?: CreateRequestBody["location"];
    } = {},
  ): SimRunResponse | null {
    if (scenario !== "hingna-bearing") return null;
    const runId = nextId(db, "sim");
    const requestId = opts.requestId ?? nextId(db, "req_hingna_sim");
    const t0 = new Date((scheduler ?? realScheduler).now()).toISOString();
    const { full } = buildHingnaBearing({
      requestId,
      t0,
      raw: opts.raw,
      buyerOrgId: opts.buyerOrgId,
      location: opts.location,
    });
    const r = replay(full, { publish: bus.publish, t0, speed: opts.speed, scheduler });
    track(runId, requestId, r);
    return { runId, scenario, requestId, startedAt: r.startedAt, durationMs: r.durationMs };
  },

  /** Accept flow used by POST /api/offers/:id/accept: stops any replay for the request, then plays the fulfil phase. */
  accept(requestId: string, offerId: string, mode: FulfilmentMode): void {
    const state = db.states.get(requestId);
    if (!state) throw new Error(`no request ${requestId}`);
    stopRunsFor(requestId);
    const t0 = new Date((scheduler ?? realScheduler).now()).toISOString();
    const phase = buildFulfilPhase({ state, offerId, mode, t0, startMs: 0 });
    track(nextId(db, "fulfil"), requestId, replay(phase, { publish: bus.publish, t0, scheduler }));
  },

  publish: bus.publish,

  /** Stops every run and reseeds the store from fixtures (the control room's Reset button). */
  reset(): void {
    for (const run of runs.values()) run.replay.stop();
    runs.clear();
    db = seedDb();
  },

  /** Read access for the MSW handlers. */
  get db(): MockDb {
    return db;
  },

  /** Tests only. */
  useScheduler(s: Scheduler | undefined): void {
    scheduler = s;
  },
};
