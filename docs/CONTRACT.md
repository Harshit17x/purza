# Purza contract — v1.2.0

Source of truth: [`packages/shared/src`](../packages/shared/src). This document mirrors it for humans.
The UI imports from `@purza/shared` and never redefines these types. If a field is missing, open an issue or note
`TODO: need <field> on <type>` in the PR description.

Every JSON block below tagged with a schema name (` ```json PartRequest `) is parsed by
`packages/shared/test/contract-doc.test.ts`, so these examples cannot drift from the code.
All example values are illustrative demo data, not measurements.

## Versioning

`CONTRACT_VERSION` follows semver:

- **patch**: docs or comments only.
- **minor**: a new optional field, a new endpoint, or a new event type. Consumers must ignore unknown event types.
- **major**: anything that can break a consumer (a removed or renamed field, a new required field, a narrowed enum).

Every change updates this file and bumps the version in the same PR.

## Units and conventions

| Thing                              | Representation                                                                 |
| ---------------------------------- | ------------------------------------------------------------------------------ |
| Money                              | integer **paise** (`pricePaise: 38000` = ₹380)                                 |
| Distance                           | **metres**                                                                     |
| Time                               | ISO-8601 **UTC** ending in `Z`; the UI shows IST                               |
| Probabilities, confidences, scores | `0–1`                                                                          |
| IDs                                | opaque strings; never parse them                                               |
| Honesty                            | every user-visible number is `measured`, `simulated` or `target` (`DataBasis`) |

Identity: buyers see `OrgMasked` (type, coarse area, distance) until an offer is **accepted**; only then does
`Offer.orgRevealed` appear. Directory coordinates are jittered by about 300 m. Raw phone numbers never appear in
any payload.

## Enums

| Enum               | Values                                                                                                                        |
| ------------------ | ----------------------------------------------------------------------------------------------------------------------------- |
| `PartFamily`       | `ball_bearing` `roller_bearing` `v_belt` `timing_belt` `oil_seal` `o_ring` `prox_sensor` `solenoid_valve` `contactor` `other` |
| `EquivTier`        | `exact` `interchangeable` `substitute`                                                                                        |
| `OrgType`          | `factory` `dealer` `repair_shop` `runner`                                                                                     |
| `StockSource`      | `confirmed_reply` `spreadsheet` `paper_photo` `voice` `history`                                                               |
| `Urgency`          | `line_down` `today` `this_week`                                                                                               |
| `RequestStatus`    | `parsing` → `needs_info` → `searching` → `offers` → `accepted` → `fulfilling` → `done`, or `failed` from any state            |
| `SignalKind`       | `fresh_stock` `old_stock` `category_prior` `fleet_graph` `reply_history` `purchase_history`                                   |
| `CandidateReply`   | `have` `dont_have` `price` `no_reply`                                                                                         |
| `Ring`             | `1` (≤ 5 km, same cluster) · `2` (≤ 25 km) · `3` (Vidarbha/national list)                                                     |
| `PartCondition`    | `new` `surplus` `used` `refurb`                                                                                               |
| `OfferStatus`      | `open` `accepted` `released`                                                                                                  |
| `FulfilmentMode`   | `pickup` `rider` `loan`                                                                                                       |
| `FulfilmentStatus` | `assigned` `picked` `delivered`                                                                                               |

## Domain objects

### PartRequest

Rules enforced by the schema:

- `parsed` is `null` only while `status` is `parsing`.
- `missingQuestions` holds **at most one** `MissingQuestion`: the question being asked this round.
  `status: "needs_info"` requires one.
- `raw.kind: "text"` needs `text`; `voice` and `photo` need `mediaUrl`, a signed URL with a 7-day lifecycle.

```json PartRequest
{
  "id": "req_hingna_001",
  "buyerOrgId": "org_demo_buyer_01",
  "raw": { "kind": "text", "text": "SKF 6205 2rs bearing 2 pcs line band hai Hingna" },
  "parsed": {
    "family": "ball_bearing",
    "designation": "6205-2RS",
    "canonicalPartId": "part_6205_2rs",
    "dims": { "bore": 25, "od": 52, "width": 15 },
    "qty": 2,
    "acceptsEquivalent": true,
    "acceptsUsed": false,
    "brandPref": "SKF"
  },
  "urgency": "line_down",
  "location": { "clusterId": "hingna_midc", "lat": 21.0907, "lon": 78.9686 },
  "confidence": 0.96,
  "missingQuestions": [],
  "status": "searching",
  "createdAt": "2026-12-15T04:30:00Z"
}
```

`MissingQuestion = { id, text, choices?: string[] }` has 2–9 choices. The buyer replies with the number
(`"1"`…`"n"`) or the label. Channels render the choices as `1 Yes / 2 No`, and the phone simulator renders them
as quick-reply buttons. A question without `choices` takes a free-text answer, such as a measurement.

```json MissingQuestion
{
  "id": "q_bore_1",
  "text": "Couldn't read a code on the photo. Is the shaft hole (bore) 25 mm?",
  "choices": ["Yes, 25 mm", "No", "I'll measure and send"]
}
```

### Candidate

`pHas = 1 − Π(1 − wᵢ·sᵢ)`. Each `reasons[].weight` is that signal's contribution `wᵢ·sᵢ`.

```json Candidate
{
  "requestId": "req_hingna_001",
  "orgId": "org_demo_dealer_03",
  "orgMasked": { "type": "dealer", "areaLabel": "Hingna MIDC, Sector C", "distanceM": 3100 },
  "pHas": 0.82,
  "reasons": [
    { "signal": "old_stock", "label": "Register photo, 21 days ago", "weight": 0.62 },
    { "signal": "reply_history", "label": "Answered 8 of 10 bearing pings", "weight": 0.4 }
  ],
  "ring": 1,
  "pingedAt": "2026-12-15T04:30:20Z",
  "repliedAt": "2026-12-15T04:33:05Z",
  "reply": "have"
}
```

### Offer

`score = 0.35·speed(ETA) + 0.25·priceFit + 0.20·trust + 0.15·tier + 0.05·freshness`, in the range 0–1.
`pricePaise` is per unit and is absent if the supplier confirmed stock without a price. `orgRevealed` is allowed
only when `status` is `accepted`. `trust.score` is 0–1, and the UI may render it as stars (×5).

```json Offer
{
  "id": "off_001",
  "requestId": "req_hingna_001",
  "orgId": "org_demo_dealer_03",
  "orgMasked": { "type": "dealer", "areaLabel": "Hingna MIDC, Sector C", "distanceM": 3100 },
  "partTier": "interchangeable",
  "partLabel": "NBC 6205-2RS",
  "qty": 2,
  "pricePaise": 38000,
  "condition": "new",
  "etaMin": 25,
  "trust": { "score": 0.94, "fills": 12, "gstVerified": true },
  "score": 0.81,
  "status": "open"
}
```

After `POST /api/offers/off_001/accept` the same offer has `"status": "accepted"` and gains:

```json OrgRevealed
{
  "name": "Demo Bearing House",
  "addressLabel": "Plot C-14, Hingna MIDC",
  "gstin": "27AAAAA0000A1Z5",
  "contactVia": "whatsapp"
}
```

### Fulfilment

There is one per accepted offer. `requestId` is included so the event can be routed. The OTP is never sent in
any payload; only `otpRequired: true` is.

```json Fulfilment
{
  "offerId": "off_001",
  "requestId": "req_hingna_001",
  "mode": "rider",
  "etaMin": 22,
  "otpRequired": true,
  "status": "picked",
  "track": [
    { "lat": 21.0951, "lon": 78.9752, "at": "2026-12-15T04:41:00Z" },
    { "lat": 21.0932, "lon": 78.9721, "at": "2026-12-15T04:42:00Z" }
  ]
}
```

### OrgDirectoryEntry and Cluster (`GET /api/orgs`)

`clusterId` is `null` for Ring-3 suppliers outside the pilot clusters. `isDemo` is `true` unless a human
confirmed the org is real, and the UI must show it.

```json OrgDirectoryEntry
{
  "id": "org_demo_dealer_03",
  "type": "dealer",
  "clusterId": "hingna_midc",
  "areaLabel": "Hingna MIDC, Sector C",
  "approxLat": 21.0938,
  "approxLon": 78.9733,
  "families": ["ball_bearing", "roller_bearing", "oil_seal"],
  "trust": { "score": 0.94, "fills": 12, "gstVerified": true },
  "isDemo": true
}
```

```json Cluster
{ "id": "hingna_midc", "name": "Hingna MIDC", "centroid": { "lat": 21.0907, "lon": 78.9686 } }
```

### KPIs (`GET /api/kpis`)

`KpiSnapshot = { window, generatedAt, metrics: { ttfc, partInHand, matchRate, responseRate, medianReply, freshness } }`.
Each metric looks like the example below. `basis` is `measured` or `simulated`; `target` is shown with a separate
"target" label. When `n = 0`, `value` is `null`.

```json KpiMetric
{
  "label": "Time to first confirmed offer (median)",
  "value": 412,
  "unit": "sec",
  "basis": "simulated",
  "n": 14,
  "target": 600,
  "series": [
    { "at": "2026-12-15T04:00:00Z", "value": 455 },
    { "at": "2026-12-15T05:00:00Z", "value": 412 }
  ]
}
```

### Inventory ingest

Rows with `confidence < 0.8` (`REVIEW_THRESHOLD`) must have `needsReview: true`, and they are published only after
an explicit `accept: true` at commit.

```json IngestPreview
{
  "ingestId": "ing_001",
  "orgId": "org_demo_dealer_03",
  "kind": "photo",
  "source": "paper_photo",
  "rows": [
    {
      "rowId": "r1",
      "rawText": "6205 2RS — 4 nos",
      "partGuess": {
        "family": "ball_bearing",
        "designation": "6205-2RS",
        "canonicalPartId": "part_6205_2rs"
      },
      "qty": 4,
      "unit": "pcs",
      "confidence": 0.93,
      "needsReview": false
    },
    {
      "rowId": "r2",
      "rawText": "63?0 ZZ — 2",
      "partGuess": { "family": "ball_bearing", "designation": "6310-ZZ" },
      "qty": 2,
      "unit": "pcs",
      "confidence": 0.55,
      "needsReview": true
    }
  ]
}
```

## HTTP endpoints

All bodies are JSON and validated with the named schema. Errors are always `ApiError` with the matching HTTP status.
There is no login over HTTP yet, so these endpoints form a sandbox: reads cover fictional requests with no chat attached (simulation runs and seeded fixtures); answer, accept, handover and replies work only on simulation runs and return `404` otherwise. Chat requests go through the authenticated channel webhooks. New runs are limited per caller and globally (`429 rate_limited`).
Request creation, clarification and offer acceptance return the full `RequestState` so the client can replace its cache. The simulated price follow-up acknowledges the request and the next snapshot carries the new price.

| Method | Path                       | Body / query                                                                                  | 2xx response                                 | Errors                                                   |
| ------ | -------------------------- | --------------------------------------------------------------------------------------------- | -------------------------------------------- | -------------------------------------------------------- |
| POST   | `/api/requests`            | `CreateRequestBody` (JSON); photo/voice media inline as a `data:` URL. Runs as a simulation   | `201 RequestState`                           | 400, 403 `sim_disabled`, 404, 429                        |
| GET    | `/api/requests`            | `ListRequestsQuery` (`?status=&limit=20`)                                                     | `200 ListRequestsResponse`                   | 400                                                      |
| GET    | `/api/requests/:id`        | — (sandbox requests; a simulation run's clock moves first)                                    | `200 RequestState`                           | 404                                                      |
| POST   | `/api/requests/:id/answer` | `AnswerBody` `{ questionId, answer }`                                                         | `200 RequestState`                           | 400, 404, 409 if not `needs_info` or stale `questionId`  |
| POST   | `/api/offers/:id/accept`   | `AcceptOfferBody` (`mode` defaults to `pickup`, optional `expectedPricePaise` and `reviewed`) | `200 RequestState` (offer has `orgRevealed`) | 404, 409 if unavailable, unpriced, changed or unreviewed |
| POST   | `/api/offers/:id/price`    | Simulated request with an open unpriced offer                                                 | `200 { ok: true }`                           | 403, 409                                                 |
| GET    | `/api/live`                | Optional `?request=req_...`                                                                   | `200 LiveFeed` (masked demo)                 | 500                                                      |
| POST   | `/api/workshop`            | Demo workspace UUID, revision and optional action                                             | `200 Workspace`                              | 400, 403, 409 with current state                         |
| POST   | `/api/inventory/ingest`    | `IngestTextBody` (JSON), or multipart `kind`, `orgId`, `file`                                 | `200 IngestPreview`                          | 400, 504                                                 |
| POST   | `/api/inventory/commit`    | `IngestCommitBody`                                                                            | `200 IngestCommitResult`                     | 400, 404                                                 |
| GET    | `/api/orgs`                | `OrgsQuery` (`?cluster=`)                                                                     | `200 OrgsResponse`                           | 400                                                      |
| GET    | `/api/kpis`                | `KpisQuery` (`?window=24h`)                                                                   | `200 KpiSnapshot`                            | 400                                                      |
| POST   | `/api/sim/run`             | `SimRunBody`                                                                                  | `201 SimRunResponse`                         | 403 `sim_disabled` unless `SIM_MODE=1`, 429              |
| POST   | `/api/telegram/webhook`    | Telegram update                                                                               | `200`                                        | 401, 503                                                 |

Pass the displayed per-piece quote as `expectedPricePaise`. For alternative brands, set `reviewed` only after explicit buyer confirmation. The server rechecks price, availability, variant, condition and quantity before accepting.

```json AcceptOfferBody
{ "mode": "pickup", "expectedPricePaise": 42000, "reviewed": false }
```

`RequestState = { request: PartRequest, candidates: Candidate[] (pHas desc), offers: Offer[] (score desc), fulfilment: Fulfilment | null }`.

```json ApiError
{ "error": { "code": "conflict", "message": "Offer off_002 is already released" } }
```

`SimScenarioId` is `hingna-bearing`, `no-reply-escalation`, `equivalent-only`, `ledger-ingest` or `api` (since 1.2.0: a request posted to `POST /api/requests`, answered only by simulated shops; `/api/sim/run` does not start it).

```json SimRunResponse
{
  "runId": "sim_001",
  "scenario": "hingna-bearing",
  "requestId": "req_hingna_001",
  "startedAt": "2026-12-15T04:30:00Z",
  "durationMs": 150000
}
```

## Realtime

The database-backed UI polls active request snapshots every two seconds, the control-room list every three seconds and metrics every six seconds. The mock worker emits events on two **broadcast** channels.

| Channel        | Carries                                            |
| -------------- | -------------------------------------------------- |
| `control-room` | every event                                        |
| `request:{id}` | the events of one request (`CHANNELS.request(id)`) |

Broadcast `event` equals `envelope.type`, and broadcast `payload` is the whole envelope:

`PurzaEvent = { type, ts, requestId, payload }`, a discriminated union on `type`. `requestId` is `null` only for `kpi.updated`.

| `type`               | `payload`                                              | Emitted when                                                                                                           |
| -------------------- | ------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------- |
| `request.created`    | `PartRequest`                                          | message received (`status: parsing`)                                                                                   |
| `request.parsed`     | `PartRequest`                                          | parse done (→ `needs_info` or `searching`)                                                                             |
| `request.updated`    | `PartRequest`                                          | any later status change (`offers`, `accepted`, `fulfilling`, `done`, `failed`, or back to `searching` after an answer) |
| `ring.escalated`     | `RingEscalated` `{ requestId, ring, candidatesAdded }` | ring 1 at start; ring 2 at +5 min; ring 3 at +10 min                                                                   |
| `candidate.pinged`   | `Candidate`                                            | ping sent                                                                                                              |
| `candidate.replied`  | `Candidate`                                            | reply parsed, including the no-reply timeout                                                                           |
| `offer.created`      | `Offer`                                                | a reply produced an offer                                                                                              |
| `offer.accepted`     | `Offer`                                                | buyer accepted (`orgRevealed` set)                                                                                     |
| `offer.released`     | `Offer`                                                | every other open offer on that request, right after `offer.accepted`                                                   |
| `fulfilment.updated` | `Fulfilment`                                           | assigned / picked / delivered / new track point                                                                        |
| `kpi.updated`        | `KpiSnapshot`                                          | after any KPI-relevant event, throttled to at most 1 per 5 s                                                           |

Clients must ignore unknown `type`s, because new event types are a minor version bump.

```json PurzaEvent
{
  "type": "candidate.replied",
  "ts": "2026-12-15T04:33:05Z",
  "requestId": "req_hingna_001",
  "payload": {
    "requestId": "req_hingna_001",
    "orgId": "org_demo_dealer_03",
    "orgMasked": { "type": "dealer", "areaLabel": "Hingna MIDC, Sector C", "distanceM": 3100 },
    "pHas": 0.82,
    "reasons": [{ "signal": "old_stock", "label": "Register photo, 21 days ago", "weight": 0.62 }],
    "ring": 1,
    "pingedAt": "2026-12-15T04:30:20Z",
    "repliedAt": "2026-12-15T04:33:05Z",
    "reply": "have"
  }
}
```

```json PurzaEvent
{
  "type": "ring.escalated",
  "ts": "2026-12-15T04:35:00Z",
  "requestId": "req_hingna_001",
  "payload": { "requestId": "req_hingna_001", "ring": 2, "candidatesAdded": 6 }
}
```

## Changes from the original spec (abridged spec → v1.0.0)

These are additions only. Nothing in the original spec was removed or renamed.

1. `PartRequest.parsed` is **nullable** while `status: "parsing"`.
2. `Offer.orgRevealed?` holds the identity shown after accept; the original spec did not say where it lives.
3. `Fulfilment.requestId` is added so events can be routed to `request:{id}`.
4. The event envelope is `{ type, ts, requestId, payload }` rather than "object plus `ts`", so payloads stay pure schema objects.
5. New events `request.updated` (status transitions that the original spec has no event for) and `offer.released` (the other offers
   after an accept). New `RingEscalated` payload.
6. New endpoint `GET /api/requests` gives the control-room feed something to load on page refresh.
7. `missingQuestions` is `MissingQuestion[]` (at most one) with structured `choices`, not `string[]`;
   `AnswerBody` carries `questionId`.
8. Spelled out: `OrgDirectoryEntry` (jittered coords, `isDemo`), `Cluster`, `KpiSnapshot`/`KpiMetric`,
   `IngestPreview`/`IngestCommitBody`, `SimRunBody`/`SimRunResponse`, `ApiError`.
