import { getSql } from "@/lib/db/client";
import { handle, json } from "@/lib/server/http";
import { liveFeed } from "@/lib/server/live-feed";

/** GET /api/live?request= — the public, masked feed behind /live (latest demo request by default). */
export const GET = handle(async (request: Request) => {
  const id = new URL(request.url).searchParams.get("request");
  return json(await liveFeed(getSql(), id && /^[\w-]{1,64}$/.test(id) ? id : null));
});
