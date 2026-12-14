import { getSql } from "@/lib/db/client";
import { requestPrice } from "@/lib/server/loop";
import { handle, loopError, simDisabled, simEnabled, json } from "@/lib/server/http";
export const POST = handle(async (_: Request, ctx: RouteContext<"/api/offers/[id]/price">) => {
  if (!simEnabled()) return simDisabled();
  const result = await requestPrice(getSql(), (await ctx.params).id);
  return result.ok ? json(result) : loopError(result);
});
