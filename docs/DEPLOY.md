# Deploying the Purza demo

The example deployment uses Vercel for the app and Supabase for Postgres with PostGIS. Telegram and Gemini are optional integrations. Check provider limits and pricing before deploying.

See the [submission walkthrough](./SUBMISSION.md) for the two modes. Apply the migration `20261214000500_demo_delivery.sql` before using the database-backed build. Use a dedicated demo database containing fictional organisations.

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

   | Name                        | Value                                                                              |
   | --------------------------- | ---------------------------------------------------------------------------------- |
   | `SUPABASE_DB_URL`           | the **pooler** URL (port 6543)                                                     |
   | `PHONE_HASH_SALT`           | `openssl rand -hex 32`                                                             |
   | `SIM_MODE`                  | `1` for the demo (simulated shops, `/api/sim/run`); `0` for live                   |
   | `NEXT_PUBLIC_USE_MOCKS`     | `0`                                                                                |
   | `NEXT_PUBLIC_MAP_TILES_KEY` | Optional [MapTiler browser key](GUIDE.md#enable-street-maps). Set before building. |
   | `TELEGRAM_BOT_TOKEN`        | from @BotFather                                                                    |
   | `TELEGRAM_WEBHOOK_SECRET`   | `openssl rand -hex 24`                                                             |
   | `CRON_SECRET`               | `openssl rand -hex 24`                                                             |
   | `GEMINI_API_KEY`            | optional: photos, voice notes, register photos                                     |

3. Deploy. If you are using a bot, configure its webhook.

   ```bash
   pnpm telegram webhook https://<your-app>.vercel.app
   ```

## 3. The clock (every minute)

Call `GET /api/cron/tick` every minute for escalation, time-outs, message retries and simulated replies. For a database scheduler, enable pg_cron and run the following in the Supabase SQL editor.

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
