import { getSql } from "@/lib/db/client";
import { eventsAfter } from "@/lib/server/events";
import { handle, json } from "@/lib/server/http";
import { tick } from "@/lib/server/loop";
import { isSandboxRequest, isSimRun, notSimulated } from "@/lib/server/sandbox";

/**
 * GET /api/requests/:id/events?after=<id> — the request's PurzaEvents after a cursor.
 * Poll it every second or two; each call also moves the request's clock.
 */
export const GET = handle(
  async (request: Request, ctx: RouteContext<"/api/requests/[id]/events">) => {
    const { id } = await ctx.params;
    const after = Number(new URL(request.url).searchParams.get("after") ?? 0) || 0;
    const sql = getSql();
    if (!(await isSandboxRequest(sql, id))) return notSimulated("request");
    if (await isSimRun(sql, id)) await tick(sql, new Date(), id);
    const events = await eventsAfter(sql, id, after);
    return json({ events, cursor: events.at(-1)?.id ?? after });
  },
);
