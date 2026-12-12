# apps/web/mocks: mocks v1

Everything here is **demo data**: orgs have `isDemo: true`,
and the KPIs are placeholders labelled `simulated`. Never put them in the deck.

| File                     | What                                                                                                                                                                           |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `fixtures/`              | 3 clusters, 40 demo orgs, 1 request in each of the 8 statuses, 8 candidates + 4 offers (`HINGNA_*`), a 20-point rider track (`FULFILMENT_WITH_TRACK`), KPIs, 3 ingest previews |
| `handlers.ts`            | MSW handlers for every endpoint in `docs/CONTRACT.md`                                                                                                                          |
| `stream.ts`              | `mockStream`: the Realtime stand-in. `subscribe(channel, fn)`, `runScenario("hingna-bearing")`, `reset()`                                                                      |
| `browser.ts` / `node.ts` | `worker` (browser) and `server` (tests)                                                                                                                                        |
| `scenarios/`             | scripted timelines; `hingna-bearing` is about 80 s at speed 1                                                                                                                  |

## Using it from the UI

```ts
import { CHANNELS, type PurzaEvent } from "@purza/shared";
import { mockStream } from "@/mocks/stream";

const off = mockStream.subscribe(CHANNELS.controlRoom, (e: PurzaEvent) => {
  /* same envelope as Realtime */
});
await fetch("/api/sim/run", {
  method: "POST",
  body: JSON.stringify({ scenario: "hingna-bearing" }),
});
```

- The handlers and the stream share one in-memory store, so `GET /api/requests/:id` always matches what was emitted.
- `POST /api/requests` always "parses" to SKF 6205-2RS and plays the script for the new request.
- `POST /api/offers/:id/accept` plays accept → release → rider → OTP → done for any open offer.
- Timestamps are shifted to "now" when they are emitted, so stopwatches tick live.
- Browser setup: see the TODO in `browser.ts` (the worker file lives in `public/`).

## Switching routes to the real API

Set `NEXT_PUBLIC_LIVE_ROUTES` to a comma-separated list of keys and those routes pass through to the
database-backed API while everything else stays mocked:

| Key               | Route                                                                            |
| ----------------- | -------------------------------------------------------------------------------- |
| `orgs`            | `GET /api/orgs`                                                                  |
| `requests.get`    | `GET /api/requests/:id`                                                          |
| `requests.create` | `POST /api/requests` (JSON only; uploads stay mocked). Pair with `requests.get`. |

A live-created request has real parsing and ranked candidates but no pings, replies or events yet:
the live loop (orchestrator, Realtime) comes next.
