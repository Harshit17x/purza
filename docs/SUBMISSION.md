# Purza | Two-minute submission walkthrough

Purza helps a factory in Nagpur find a spare when a line stops. The supplier and buyer demo shares one fictional workspace in the same browser. There are no payments or real dispatches.

Prefer to watch first? The [2-minute pitch video](https://github.com/Harshit17x/purza/releases/download/pitch-video/purza-pitch.mp4) covers the problem, the three steps, a demo and how Purza scales.

See the [page guide and map setup](GUIDE.md) for phone controls, the supplier directory and optional MapTiler configuration.

## Rehearsal

| Time      | Show                                              | Point to make                                                                                                                                                                                |
| --------- | ------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0–12 s    | Home, then **Explode view**                       | A conveyor has stopped. The fitter needs two 6205-2RS bearings.                                                                                                                              |
| 12–32 s   | **For suppliers**                                 | The quantity `1-2` is ambiguous. Check the fictional shelf, enter `4` in the empty field and publish all three rows.                                                                         |
| 32–50 s   | **Continue as buyer**                             | Enter `6205 bearing chahiye` if you want to show the clarification. Choose 2RS, set Qty to 2, brand SKF and area Hingna.                                                                     |
| 50–75 s   | **Ask nearby shops** then **Respond as supplier** | Explain why this shop is a lead. Send the ₹420 quote and choose **View as buyer**.                                                                                                           |
| 75–95 s   | Compare the ₹840 total with the alternative brand | Check the quantity, condition and ETA. The alternative needs explicit review. Reserve the SKF offer.                                                                                         |
| 95–110 s  | Read the six digits, then **Verify as supplier**  | Enter the code and confirm. Show the two pieces remaining and click through the recap.                                                                                                       |
| 110–120 s | **Run again**                                     | Explain the next pilot metric, request to handover. Text identification passed 121 development cases and 39 held-out cases. This does not measure supplier response or delivery performance. |

A fresh browser profile gives a clean workspace. **Run again** clears the current order and keeps published quantities. Use **Release reservation** to abandon an unfinished pickup.

## Choose a mode

- **Laptop demo without database** — after installing dependencies, run `NEXT_PUBLIC_USE_MOCKS=1 SIM_MODE=1 pnpm --filter @purza/web exec next dev --port 3100`. Open [the app](http://localhost:3100). The workshop stores data in the browser. The control room uses fixtures. The live feed offers the replay.
- **Database demo** — use a dedicated local Supabase installation with the migrations applied, including `20261214000500_demo_delivery.sql`. Run `pnpm db:start` and `pnpm db:seed` against the local demo database. Configure `SUPABASE_DB_URL`, `SIM_MODE=1` and `NEXT_PUBLIC_USE_MOCKS=0` before build and start. Keep bot and model keys empty for a self-contained rehearsal. See [deployment](./DEPLOY.md).
- **Replay backup** — use `/demo`. Press Play and choose 1×, 2×, 4× or 8×. This page runs a local timeline after its assets load. About 80 playback seconds represent 30 scenario minutes. The buyer selects the exact new SKF offer at 55 seconds. The downtime estimate assumes ₹40,000 per hour.
- **Live engine** — on `/live`, run Hingna bearing at 20×. Pick a priced offer, leave the page open through pickup and reload the pinned link. The alternative scenario changes the brand. The escalation scenario silences ring one. Use `/control-room` to inspect lead reasons and timing. Keep the clock job from the deployment guide enabled for unattended requests.

## Boundaries

The workshop runs the catalogue, matcher and pricing rules in a separate browser or database workspace. It deliberately stays out of Telegram, shared inventory and operator KPIs. The buyer and supplier switches simulate two people. The additional comparison shop has a small example catalogue. The Telegram channel supports Excel, register images and voice with the appropriate readers configured. The browser desk accepts text, CSV and TSV. Handovers, GST indicators, trust data and riders in these demonstrations are fictional.

The database clock retries queued Telegram messages and clears inactive demo workspaces after seven days. Run `pnpm test:db` on a fresh seeded test database before manual runs. The suite expects the initial fixture counts. CI builds in browser and database modes and exercises the submission flow in Chromium.
