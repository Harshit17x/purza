import { AcceptOfferBody } from "@purza/shared";
import { getSql } from "@/lib/db/client";
import { getRequestState } from "@/lib/db/requests";
import { handle, invalid, json, loopError, readJson } from "@/lib/server/http";
import { acceptOffer } from "@/lib/server/loop";

/** POST /api/offers/:id/accept — returns RequestState with the supplier revealed. */
export const POST = handle(
  async (request: Request, ctx: RouteContext<"/api/offers/[id]/accept">) => {
    const { id } = await ctx.params;
    const body = AcceptOfferBody.safeParse((await readJson(request)) ?? {});
    if (!body.success) return invalid(body.error);
    const sql = getSql();
    const res = await acceptOffer(sql, id, body.data.mode, new Date(), body.data);
    if (!res.ok) return loopError(res);
    return json(await getRequestState(sql, res.requestId));
  },
);
