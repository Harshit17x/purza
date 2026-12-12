import { setupWorker } from "msw/browser";
import { handlers } from "./handlers";

/**
 * Browser worker. Start it only when NEXT_PUBLIC_USE_MOCKS=1, before the first fetch:
 *   if (process.env.NEXT_PUBLIC_USE_MOCKS === "1") await worker.start({ onUnhandledFrame: "bypass" });
 * TODO(ag): needs public/mockServiceWorker.js. Generate it with
 *   pnpm --filter @purza/web exec msw init public
 * and start the worker from a client provider in lib/client.
 */
export const worker = setupWorker(...handlers);
