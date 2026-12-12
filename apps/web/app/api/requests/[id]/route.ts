import { getSql } from "@/lib/db/client";
import { getRequestState } from "@/lib/db/requests";
import { apiError, handle, json } from "@/lib/server/http";

export const GET = handle(async (_request: Request, ctx: RouteContext<"/api/requests/[id]">) => {
  const { id } = await ctx.params;
  const state = await getRequestState(getSql(), id);
  return state ? json(state) : apiError(404, "not_found", `No request ${id}`);
});
