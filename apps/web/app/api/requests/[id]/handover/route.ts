import { z } from "zod";
import { getSql } from "@/lib/db/client";
import { getRequestState } from "@/lib/db/requests";
import { handle, invalid, json, loopError, readJson } from "@/lib/server/http";
import { confirmHandover } from "@/lib/server/loop";
import { isSimRun, notSimulated } from "@/lib/server/sandbox";

const HandoverBody = z.object({ otp: z.string().regex(/^\d{6}$/) });

/**
 * POST /api/requests/:id/handover — enter the 6-digit code at the gate (simulation runs only;
 * a real supplier sends the code in their chat).
 */
export const POST = handle(
  async (request: Request, ctx: RouteContext<"/api/requests/[id]/handover">) => {
    const { id } = await ctx.params;
    const body = HandoverBody.safeParse(await readJson(request));
    if (!body.success) return invalid(body.error);
    const sql = getSql();
    if (!(await isSimRun(sql, id))) return notSimulated("request");
    const res = await confirmHandover(sql, id, body.data.otp);
    if (!res.ok) return loopError(res);
    return json(await getRequestState(sql, id));
  },
);
