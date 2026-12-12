import type { RequestState } from "@purza/shared";
import { buildHingnaBearing } from "../scenarios/hingna-bearing";
import { STATIC_REQUEST_STATES } from "./requests";

/**
 * Mock fixtures v1. All DEMO data (isDemo orgs, placeholder KPIs). Validated against @purza/shared
 * in mocks/__tests__/fixtures.test.ts.
 */

export { CLUSTERS } from "./geo";
export { ORGS, getOrg, orgId, revealedFor } from "./orgs";
export { kpiSnapshot, emptyKpiSnapshot } from "./kpis";
export { INGEST_CSV, INGEST_PHOTO, INGEST_TEXT, INGEST_TEXT_INPUT } from "./ingest";
export { FULFILMENT_WITH_TRACK } from "./requests";

const hingna = buildHingnaBearing();

/** The demo request at status "offers": 8 candidates, 4 offers (every tier and condition). */
export const HINGNA_OFFERS_STATE: RequestState = hingna.offersSnapshot;
export const HINGNA_CANDIDATES = HINGNA_OFFERS_STATE.candidates;
export const HINGNA_OFFERS = HINGNA_OFFERS_STATE.offers;

/** One request in every status, newest first. */
export const REQUEST_STATES: RequestState[] = [HINGNA_OFFERS_STATE, ...STATIC_REQUEST_STATES].sort(
  (a, b) => Date.parse(b.request.createdAt) - Date.parse(a.request.createdAt),
);
