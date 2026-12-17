# Purza — Breakdown SOS for Nagpur's factories

A missing bearing can stop an entire conveyor. Purza helps a factory find a nearby spare even when suppliers track stock in paper registers, spreadsheets or messages.

![Purza home page with the interactive 6205-2RS gear assembly](docs/screenshots/home.png)

**[Watch the 2-minute pitch video](https://github.com/Harshit17x/purza/releases/download/pitch-video/purza-pitch.mp4)** (Hinglish, captioned) · **Live:** [purza.vercel.app](https://purza.vercel.app) · **Team:** Ajay Dhakar (lead), Harshit Bisht, Hariom Singh Chauhan

[Page guide and map setup](docs/GUIDE.md) · [Two-minute walkthrough](docs/SUBMISSION.md) · [Mobile preview](docs/screenshots/mobile.png) · [Exploded view](docs/screenshots/exploded.png)

A maintenance engineer sends a part number in Hindi, Marathi or English. Here is how the sourcing engine handles it.

1. **Understands** the part: rules and alias tables first (golden set: 121/121), an optional AI reader
   for photos and voice, and one clear question when it isn't sure.
2. **Finds who probably has it**, even with imperfect data: fresh stock, old stock (decayed), shop type,
   same machines, past replies. Every candidate comes with reasons.
3. **Asks nearby shops in parallel**: ring 1 (≤ 5 km) at once, ring 2 after 5 minutes, ring 3 after 10,
   only while nobody has confirmed.
4. **Ranks offers** by speed, price, trust and exact vs equivalent brand. The shop stays anonymous
   until the buyer accepts.
5. **Hands over safely** with a 6-digit code, then raises the shop's trust score.
6. **Learns**: every "have it" or "don't have" updates the stock table, and shops can import stock from
   a list, a spreadsheet or a photo of their register.

## Present the demo

Open the [two-minute walkthrough](docs/SUBMISSION.md). Start at `/supplier` to publish the sample register and switch to `/buyer` to complete the order. The interactive workshop uses fictional stock and never contacts a business. The separate `/demo` route plays a deterministic replay in the browser. With Postgres configured, `/live` runs the outreach engine and `/control-room` follows the requests.

## Try it

- **Telegram:** message the bot and send `/start` (in demo mode you become the Hingna factory buyer),
  then a part: `SKF 6205 2rs bearing 2 pcs, line band hai`.
- **Simulation:** `POST /api/sim/run {"scenario":"hingna-bearing","speed":10}` runs a breakdown on
  the real engine with simulated shops.

## Run locally

Use Node 22.12+ and pnpm. For the browser-only demo, start here.

```bash
pnpm install --frozen-lockfile
NEXT_PUBLIC_USE_MOCKS=1 SIM_MODE=1 pnpm --filter @purza/web exec next dev --port 3100
```

Open [the supplier desk](http://localhost:3100/supplier). Set the first quantity to 4 and publish. Use the same browser to continue as buyer.

### Database mode

Docker is required for the local Supabase database. On an existing local installation, run `pnpm db:migrate` after starting it and before seeding. Use a dedicated demo database.

```bash
pnpm install
pnpm db:start && pnpm db:seed
test -e apps/web/.env.local || cp .env.example apps/web/.env.local
# Set NEXT_PUBLIC_USE_MOCKS=0 to use the local database.
pnpm --filter @purza/web exec next dev --port 3100
pnpm telegram poll                      # optional: the Telegram bot, no public URL needed
```

Checks: `pnpm test`, `pnpm test:db` (local DB), `pnpm test:golden`, `pnpm lint`, `pnpm typecheck`.

See the [deployment guide](docs/DEPLOY.md) for Vercel and Supabase.

## How it is built

| Path              | What                                                                                       |
| ----------------- | ------------------------------------------------------------------------------------------ |
| `packages/shared` | The contract: Zod schemas for requests, candidates, offers, events, KPIs, stock imports     |
| `packages/core`   | Pure, tested engine: parser, matcher, outreach timing, reply parser, offer ranking, stock import, KPIs, simulated shops |
| `apps/web`        | Next.js app: API routes, the live loop (`lib/server/loop.ts`), Telegram channel, site       |
| `supabase`        | Postgres + PostGIS migrations, row-level security, masked views                            |
| `scripts`         | Seed, golden-set runner, Telegram setup                                                    |

Core functions take time and randomness as inputs, so the simulator drives the real engine and a run
is reproducible. Every number on screen says whether it is **measured**, **simulated** or a **target**;
anything involving demo organisations counts as simulated.

### API

There is no login over HTTP yet, so the public API is a sandbox. It reads fictional requests that no chat is attached to, and changes only simulation runs, whose messages never reach a real chat. Requests made on Telegram are handled through the authenticated webhook and appear masked in `/api/live`. New runs are rate-limited (`429`).

| Method | Path                               | What                                               |
| ------ | ---------------------------------- | -------------------------------------------------- |
| POST   | `/api/requests`                    | New simulation run (parse, rank, ping ring 1); media inline as `data:` URLs; `SIM_MODE=1` |
| GET    | `/api/requests` · `/api/requests/:id` | Sandbox list · full state (moves a simulation run's clock) |
| POST   | `/api/requests/:id/answer`         | Answer the one open question (simulation runs)     |
| GET    | `/api/requests/:id/events`         | Contract events after a cursor                     |
| POST   | `/api/workshop`                     | Load or update one fictional workspace in database demo mode |
| POST   | `/api/offers/:id/price`              | Follow up on an unpriced offer                      |
| POST   | `/api/offers/:id/accept`           | Accept an offer; reveals the shop, issues the code (simulation runs) |
| POST   | `/api/requests/:id/handover`       | Enter the 6-digit code (simulation runs)           |
| GET    | `/api/kpis?window=24h`             | KPIs with their basis and targets                  |
| GET    | `/api/orgs`                        | Masked directory                                   |
| POST   | `/api/telegram/webhook`            | Telegram updates                                   |
| GET    | `/api/cron/tick`                   | Escalation and time-outs (call every minute)       |
| POST   | `/api/sim/run` and other sim tools | Only with `SIM_MODE=1`                             |

## Privacy and trust

The workshop shares one fictional order, including its handover code, between both roles. The live feed masks handover codes and phone numbers. The Telegram path retains chat identifiers and messages for routing. Use fictional data for demonstrations. Before a real pilot, add role-based access for operators, review retention and obtain participant consent.
