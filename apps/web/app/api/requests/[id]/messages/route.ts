import { getSql } from "@/lib/db/client";
import { handle, json, simDisabled, simEnabled } from "@/lib/server/http";

/**
 * GET /api/requests/:id/messages — the conversation log (sim mode only: after accept it contains
 * the supplier's name and the handover code, so it must never be public).
 */
export const GET = handle(
  async (_request: Request, ctx: RouteContext<"/api/requests/[id]/messages">) => {
    if (!simEnabled()) return simDisabled();
    const { id } = await ctx.params;
    const rows = await getSql()`
    select id, org_id, direction, channel::text as channel, body, created_at
    from messages where request_id = ${id} order by id`;
    return json({
      messages: rows.map((m) => ({
        id: Number(m.id),
        orgId: m.org_id,
        to: m.direction === "out" ? (m.org_id ? "supplier" : "buyer") : null,
        from: m.direction === "in" ? (m.org_id ? "supplier" : "buyer") : null,
        channel: m.channel,
        body: m.body,
        at: m.created_at.toISOString(),
      })),
    });
  },
);
