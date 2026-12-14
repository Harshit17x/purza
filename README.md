# Purza — Breakdown SOS for Nagpur's factories

When a machine stops for a ₹300 bearing, the part is usually somewhere within 10 km: on a dealer's
shelf, in another factory's stores, in a repair shop's drawer. Nobody can find it fast, because stock
lives in paper registers, messy spreadsheets and people's heads.

Purza finds it. A maintenance engineer sends one message (text, photo or voice note, in Hindi,
Marathi or English) and Purza:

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

## Try it

- **Telegram:** message the bot and send `/start` (in demo mode you become the Hingna factory buyer),
  then a part: `SKF 6205 2rs bearing 2 pcs, line band hai`.
- **Simulation:** `POST /api/sim/run {"scenario":"hingna-bearing","speed":10}` runs a breakdown on
  the real engine with simulated shops.

## Run locally

Needs Node 22+, pnpm and Docker.

```bash
pnpm install
pnpm db:start && pnpm db:seed
cp .env.example apps/web/.env.local     # fill in what you need; everything is optional
pnpm --filter @purza/web exec next dev --port 3100
pnpm telegram poll                      # optional: the Telegram bot, no public URL needed
```

Checks: `pnpm test`, `pnpm test:db` (local DB), `pnpm test:golden`, `pnpm lint`, `pnpm typecheck`.

Deploying for free (Vercel + Supabase): [docs/DEPLOY.md](docs/DEPLOY.md).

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

| Method | Path                               | What                                               |
| ------ | ---------------------------------- | -------------------------------------------------- |
| POST   | `/api/requests`                    | New request (parse, rank, ping ring 1)             |
| GET    | `/api/requests` · `/api/requests/:id` | List · full state (also moves the clock)        |
| POST   | `/api/requests/:id/answer`         | Answer the one open question                       |
| GET    | `/api/requests/:id/events`         | Contract events after a cursor                     |
| POST   | `/api/offers/:id/accept`           | Accept an offer; reveals the shop, issues the code |
| POST   | `/api/requests/:id/handover`       | Enter the 6-digit code                             |
| GET    | `/api/kpis?window=24h`             | KPIs with their basis and targets                  |
| GET    | `/api/orgs`                        | Masked directory                                   |
| POST   | `/api/telegram/webhook`            | Telegram updates                                   |
| GET    | `/api/cron/tick`                   | Escalation and time-outs (call every minute)       |
| POST   | `/api/sim/run` and other sim tools | Only with `SIM_MODE=1`                             |

## Privacy and trust

Phone numbers are stored only as salted hashes. A shop's name and address are revealed only on the
accepted offer. Low-confidence stock is never shown to buyers until a person confirms it. Handover
codes are stored hashed and lock after five wrong tries.

## Costs

Zero. Vercel Hobby, Supabase Free, Telegram Bot API, and optionally the Gemini API free tier.
