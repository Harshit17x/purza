import { z } from "zod";
import { Id } from "@purza/shared";
import { getSql } from "@/lib/db/client";
import { getRequestState } from "@/lib/db/requests";
import {
  handle,
  invalid,
  json,
  loopError,
  readJson,
  simDisabled,
  simEnabled,
} from "@/lib/server/http";
import { recordReply } from "@/lib/server/loop";
import { isSimRun, notSimulated } from "@/lib/server/sandbox";

const ReplyBody = z.object({ orgId: Id, text: z.string().min(1).max(500) });

/**
 * POST /api/requests/:id/replies — a supplier reply typed by hand (sim mode only).
 * Real replies arrive through the channel webhooks.
 */
export const POST = handle(
  async (request: Request, ctx: RouteContext<"/api/requests/[id]/replies">) => {
    if (!simEnabled()) return simDisabled();
    const { id } = await ctx.params;
    const body = ReplyBody.safeParse(await readJson(request));
    if (!body.success) return invalid(body.error);
    const sql = getSql();
    if (!(await isSimRun(sql, id))) return notSimulated("request");
    const res = await recordReply(sql, id, body.data.orgId, body.data.text);
    if (!res.ok) return loopError(res);
    return json({ outcome: res.outcome, state: await getRequestState(sql, id) });
  },
);
