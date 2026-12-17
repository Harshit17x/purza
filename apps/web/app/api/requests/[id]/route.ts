import { getSql } from "@/lib/db/client";
import { getRequestState } from "@/lib/db/requests";
import { apiError, handle, json } from "@/lib/server/http";
import { tick } from "@/lib/server/loop";
import { isSandboxRequest, isSimRun, notSimulated } from "@/lib/server/sandbox";

/**
 * GET /api/requests/:id — for a simulation run, moves its clock first (due replies, escalation).
 * Sandbox requests only; chat requests appear masked in /api/live.
 */
export const GET = handle(async (_request: Request, ctx: RouteContext<"/api/requests/[id]">) => {
  const { id } = await ctx.params;
  const sql = getSql();
  if (!(await isSandboxRequest(sql, id))) return notSimulated("request");
  // Only simulation runs advance here; a seeded fixture is shown as stored.
  if (await isSimRun(sql, id)) await tick(sql, new Date(), id);
  const state = await getRequestState(sql, id);
  return state ? json(state) : apiError(404, "not_found", `No request ${id}`);
});
