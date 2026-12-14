# Using Purza

Purza helps maintenance teams in Nagpur source spare parts when a machine stops. An engineer describes the part, nearby suppliers confirm stock and price, and the buyer chooses an offer. A six-digit code confirms the handover. The demo uses fictional organisations, prices and trips. It never takes payment.

**Fastest introduction** — Open `/demo`, select **8×** and press **Play the demo**. To try both roles yourself, start at `/supplier` and follow the example below.

[Phone Live Feed](screenshots/live-mobile.png) · [Phone Control Room](screenshots/control-mobile.png) · [Phone Network](screenshots/network.png) · [Desktop Control Room](screenshots/control-room.png)

On a phone, open the menu beside **Find a part** for the other pages. The globe switches between English, Hindi and Marathi. The steps here use English button labels.

## Complete a purchase in the workshop

Use the same browser profile and site address throughout. In this demonstration you play both roles. The workshop has its own inventory and orders. For the separate operator dashboard and Telegram-style messages, launch a scenario from Live Feed.

1. **For suppliers** (`/supplier`). Check the sample stock register. Replace the uncertain first quantity with `4` and leave the price at ₹420 per piece. Select **Publish stock**, then **Continue as buyer**. To try your own data later, open the import section and paste text or use the supported CSV or TSV format. Check the parsed part numbers and counts before publishing.
2. **Find a part** (`/buyer`). Check that the part is SKF 6205-2RS, the quantity is 2 and the area is Hingna. Review the urgency and whether another brand is acceptable. Select **Ask nearby shops**.
3. **Send the offer**. Choose **Respond as supplier**, review the request and select **Send quote** for two pieces at ₹420 each. Choose **View as buyer**.
4. **Reserve**. Compare the brand, condition, quantity, arrival estimate and total. Review any substitute explicitly before accepting it. For this example choose **Pickup** and **Reserve · ₹840** on the SKF offer. A simulated rider is also available. If you need to cancel before handover, use **Release reservation**.
5. **Confirm collection**. Read the six digits on the buyer screen. At handover choose **Verify as supplier**, enter those digits and press **Confirm handover**. You should see a receipt and **Remaining stock · 2**. Step through the highlights. **Run again** clears the finished order and keeps the updated stock.

## Explore the other pages

| Page                           | What to do                                                                                                                                                                                                                                                                                                                                                               |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Home (`/`)                     | Use the assembly controls to separate the bearing components. Scroll to the part finder at `/#play`, try `6205 bearing chahiye`, then choose **2RS**. The preview shows how Purza clarifies an ambiguous part. Start an order with **Find a part**.                                                                                                                      |
| How it works (`/about`)        | Read how Purza matches a request and compare the cost of downtime using the sliders. These are estimates based on the values you enter.                                                                                                                                                                                                                                  |
| Network (`/network`)           | Browse 40 demo organisations. Search a part or area, or combine the area, type and part filters. For example, choose Hingna MIDC, dealer and V-belt. Tap a card to see its approximate location. With a map key, tap a pin or use **Show all locations** to reset the view. **Clear** resets the filters.                                                                |
| Replay (`/demo`)               | Press Play, pause or drag the timeline. On smaller screens switch between the conversation, map and offers. At 1× the demo lasts about 80 seconds and represents 30 scenario minutes. Acceptance and delivery happen automatically.                                                                                                                                      |
| Live Feed (`/live`)            | In database simulation mode select **Hingna bearing**, then **Run a simulated breakdown**. Look at the buyer and shop messages, choose a priced exact offer and leave the page open until **Delivered** appears. Choose a previous request below the panels, or follow the newest one. Handover codes are hidden here. In browser-only mode this page offers the replay. |
| Control Room (`/control-room`) | Filter by status or industrial cluster. Pick a request in the left column or the phone selector. Review offers, contacted shops and the reason each shop was considered. **Review in feed** opens that request in database mode. On phones, tap **Last 24 hours** for metrics or switch between **Offers**, **Map** and **Shops**.                                       |

### Read the map

The Network directory covers the demo network. The map on a request covers only shops already contacted for that request. The star is the buyer. The letter on each shop matches its label in the live chat. Tap a marker or use **List** for distance and reply status. **Radar** spreads the markers apart to keep them readable. It is a schematic. **Street map** uses approximate positions. If the map service fails, the list and radar remain usable.

**Use my location** asks your browser for permission and orders the directory by straight-line distance. Purza uses the device coordinates in the current tab and does not save them or submit them to the directory API. Tap **Clear location** to stop sorting. A laptop preview at `127.0.0.1` runs on that computer only. Use the deployed HTTPS address on your phone for [browser location access](https://developer.mozilla.org/en-US/docs/Web/API/Geolocation/getCurrentPosition). If permission is denied, choose the area manually.

## Enable street maps

1. Create a [MapTiler browser key](https://docs.maptiler.com/guides/developer/credentials/api-key/) and restrict its allowed HTTP origins to your site. Use a separate development key for the local hosts you use, such as `localhost` and `127.0.0.1`. This key is visible to browsers. Keep server credentials out of public variables.
2. In `apps/web/.env.local`, add or replace this one line. Preserve other settings and keep the file out of Git.

   ```dotenv
   NEXT_PUBLIC_MAP_TILES_KEY=your_maptiler_browser_key
   ```

3. Restart the development server. From the repository root, run `pnpm --filter @purza/web exec next dev --port 3100` and open [Network on localhost](http://localhost:3100/network). Production builds embed the key. Set the same variable in the hosting environment before building, then rebuild and restart or redeploy. Refreshing a previously built preview alone cannot pick up a changed key.
4. Confirm that **Street map** appears on a request and that a directory card selects its pin. If the service rejects a key, check your origin restrictions and retry. The [Leaflet tile layer](../apps/web/components/live/street-map.tsx) uses [MapTiler raster tiles](https://docs.maptiler.com/leaflet/examples/raster-tiles-in-leaflet-js/). Leave the key empty for a key-free demo.

### Where listings come from

The map key supplies the street background. The [Network directory](../apps/web/components/live/directory.tsx) requests `GET /api/orgs` and displays demo entries. In database mode the [query](../apps/web/lib/db/orgs.ts) reads the masked database view `v_orgs_masked`, including area, part families and approximate coordinates. In mock mode the [fixtures](../apps/web/mocks/fixtures/orgs.ts) provide those entries.

Publishing workshop stock does not register a public business. To list real suppliers, add authenticated onboarding with an explicit visibility choice and a way to withdraw it. Have the server return only eligible public business profiles and approximate coordinates, then adapt the demo-only directory filter. Keep private buyer locations, individual phone numbers and codes out of that public response.

For setup see [Run locally](../README.md#run-locally), the [two-minute presentation](SUBMISSION.md) and [deployment guide](DEPLOY.md).
