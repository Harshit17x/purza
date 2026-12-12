import type { RequestState } from "@purza/shared";
import { state } from "./builders";
import { acceptedState, doneState, failedState, fulfillingState } from "./requests-closed";
import { needsInfo, parsing, searchingState } from "./requests-open";

/**
 * One request per status besides "offers" (that one is the hingna-bearing snapshot; see index.ts).
 * Demo data: buyers and suppliers are the demo orgs in orgs.ts.
 */
export { FULFILMENT_WITH_TRACK } from "./requests-closed";

export const STATIC_REQUEST_STATES: RequestState[] = [
  state(parsing),
  state(needsInfo),
  searchingState,
  acceptedState,
  fulfillingState,
  doneState,
  failedState,
];
