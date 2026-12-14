import { PurzaEvent, type PurzaEventType, type RequestState } from "@purza/shared";
import type { Db } from "@/lib/db/client";
import { getRequestState } from "@/lib/db/requests";

/**
 * Persists PurzaEvent envelopes, built from the request's current state so every payload matches the
 * contract. Readers (SSE endpoint, Realtime relay) take them from the events table in id order.
 */

export type EventSpec =
  | { type: "request.created" | "request.parsed" | "request.updated" }
  | { type: "ring.escalated"; ring: 1 | 2 | 3; candidatesAdded: number }
  | { type: "candidate.pinged" | "candidate.replied"; orgId: string }
  | { type: "offer.created" | "offer.accepted" | "offer.released"; offerId: string }
  | { type: "fulfilment.updated" };

function payloadFor(state: RequestState, spec: EventSpec): unknown {
  switch (spec.type) {
    case "request.created":
    case "request.parsed":
    case "request.updated":
      return state.request;
    case "ring.escalated":
      return {
        requestId: state.request.id,
        ring: spec.ring,
        candidatesAdded: spec.candidatesAdded,
      };
    case "candidate.pinged":
    case "candidate.replied":
      return state.candidates.find((c) => c.orgId === spec.orgId);
    case "offer.created":
    case "offer.accepted":
    case "offer.released":
      return state.offers.find((o) => o.id === spec.offerId);
    case "fulfilment.updated":
      return state.fulfilment;
  }
}

export async function emit(db: Db, requestId: string, specs: EventSpec[], now = new Date()) {
  if (!specs.length) return;
  const state = await getRequestState(db, requestId);
  if (!state) return;
  const rows = specs.map((spec) => {
    const env = PurzaEvent.parse({
      type: spec.type satisfies PurzaEventType,
      ts: now.toISOString(),
      requestId,
      payload: payloadFor(state, spec),
    });
    return { request_id: requestId, type: env.type, payload: env, ts: now };
  });
  await db`
    insert into events (request_id, type, payload, ts)
    select r.request_id, r.type, r.payload, r.ts
    from jsonb_to_recordset(${db.json(rows as never)}) as r(request_id text, type text, payload jsonb, ts timestamptz)`;
}

export async function eventsAfter(db: Db, requestId: string, afterId: number, limit = 200) {
  const rows = await db`
    select id, payload from events where request_id = ${requestId} and id > ${afterId}
    order by id limit ${limit}`;
  return rows.map((r) => ({ id: Number(r.id), event: r.payload as PurzaEvent }));
}
