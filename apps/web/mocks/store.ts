import type { IngestPreview, KpiSnapshot, PurzaEvent, RequestState } from "@purza/shared";
import { kpiSnapshot, REQUEST_STATES } from "./fixtures";
import { reduceRequestState } from "./reducer";

/** The mock "database": request states folded from events, plus KPIs and pending ingests. */
export interface MockDb {
  states: Map<string, RequestState>;
  kpis: KpiSnapshot;
  ingests: Map<string, IngestPreview>;
  seq: number;
}

export function seedDb(): MockDb {
  return {
    states: new Map(REQUEST_STATES.map((s) => [s.request.id, structuredClone(s)])),
    kpis: kpiSnapshot(),
    ingests: new Map(),
    seq: 0,
  };
}

export function applyEvent(db: MockDb, event: PurzaEvent): void {
  if (event.type === "kpi.updated") {
    db.kpis = event.payload;
    return;
  }
  const next = reduceRequestState(db.states.get(event.requestId), event);
  if (next) db.states.set(event.requestId, next);
}

export const nextId = (db: MockDb, prefix: string) =>
  `${prefix}_${String(++db.seq).padStart(3, "0")}`;
