# Deploying Purza for free

Everything below runs on free tiers: **Vercel Hobby** (the app), **Supabase Free** (Postgres with
PostGIS), **Telegram Bot API** and, optionally, the **Google Gemini API free tier**. No card needed.

## 1. Database (Supabase)

1. Create a project at [supabase.com](https://supabase.com). Note its region: `apps/web/vercel.json`
   runs the functions next to it (`hnd1` = Tokyo, `bom1` = Mumbai, `sin1` = Singapore).
2. Project Settings → Database → copy two connection strings:
   - **Direct** (port 5432) for migrations and the seed.
   - **Transaction pooler** (port 6543) for the app on Vercel.
3. From this repo:

   ```bash
   npx supabase db push --db-url "<direct url>"
   SUPABASE_DB_URL="<direct url>" pnpm db:seed
   ```

## 2. App (Vercel)

1. Import the GitHub repo in Vercel. **Root Directory:** `apps/web` (Vercel detects pnpm and the
   workspace).
2. Environment variables (Vercel accepts a pasted `.env` block):

   | Name                      | Value                                                            |
   | ------------------------- | ---------------------------------------------------------------- |
   | `SUPABASE_DB_URL`         | the **pooler** URL (port 6543)                                   |
   | `PHONE_HASH_SALT`         | `openssl rand -hex 32`                                           |
   | `SIM_MODE`                | `1` for the demo (simulated shops, `/api/sim/run`); `0` for live |
   | `NEXT_PUBLIC_USE_MOCKS`   | `0`                                                              |
   | `TELEGRAM_BOT_TOKEN`      | from @BotFather                                                  |
   | `TELEGRAM_WEBHOOK_SECRET` | `openssl rand -hex 24`                                           |
   | `CRON_SECRET`             | `openssl rand -hex 24`                                           |
   | `GEMINI_API_KEY`          | optional: photos, voice notes, register photos                   |

3. Deploy, then point Telegram at it:

   ```bash
   pnpm telegram webhook https://<your-app>.vercel.app
   ```

## 3. The clock (every minute, free)

Escalation to ring 2/3, time-outs and simulated replies move on `GET /api/cron/tick`. Vercel Hobby
crons run only daily, so let the database call it. In the Supabase SQL editor:

```sql
create extension if not exists pg_net;
select cron.schedule(
  'purza-tick',
  '* * * * *',
  $$ select net.http_get(
       url := 'https://<your-app>.vercel.app/api/cron/tick',
       headers := jsonb_build_object('Authorization', 'Bearer <CRON_SECRET>')
     ) $$
);
```

Opening a request (`GET /api/requests/:id`) also moves that request's clock, so a demo never stalls.

## 4. Check it

```bash
curl -X POST https://<your-app>.vercel.app/api/sim/run \
  -H 'content-type: application/json' -d '{"scenario":"hingna-bearing","speed":10}'
curl https://<your-app>.vercel.app/api/kpis?window=24h
```

Then send `/start` to the bot. `pnpm telegram invites` prints each shop's and factory's invite link
(run it with `SUPABASE_DB_URL` set to the direct URL).

## Local alternative (no deploy)

```bash
pnpm db:start && pnpm db:seed
pnpm --filter @purza/web exec next dev --port 3100
pnpm telegram poll        # forwards Telegram updates to localhost and ticks the clock
```
