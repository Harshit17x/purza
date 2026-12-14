import { getSql } from "@/lib/db/client";
import { getRequestState } from "@/lib/db/requests";
import { apiError, handle, json } from "@/lib/server/http";
import { tick } from "@/lib/server/loop";

/** GET /api/requests/:id — moves the request's clock first (due sim replies, escalation). */
export const GET = handle(async (_request: Request, ctx: RouteContext<"/api/requests/[id]">) => {
  const { id } = await ctx.params;
  const sql = getSql();
  await tick(sql, new Date(), id);
  const state = await getRequestState(sql, id);
  return state ? json(state) : apiError(404, "not_found", `No request ${id}`);
});
