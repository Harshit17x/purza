import { getSql } from "@/lib/db/client";
import { apiError, handle, json } from "@/lib/server/http";
import { tick } from "@/lib/server/loop";

/**
 * GET /api/cron/tick — moves every open request's clock. Hit it every minute from any free
 * scheduler (Supabase pg_cron + pg_net, cron-job.org…). With CRON_SECRET set, send
 * "Authorization: Bearer <secret>".
 */
export const GET = handle(async (request: Request) => {
  const secret = process.env.CRON_SECRET;
  if (secret && request.headers.get("authorization") !== `Bearer ${secret}`) {
    return apiError(401 as never, "validation", "Bad cron secret");
  }
  const sql = getSql();
  await sql`delete from demo_workspaces where updated_at < now()-interval '7 days'`;
  return json(await tick(sql));
});
