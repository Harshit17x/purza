import { KpisQuery } from "@purza/shared";
import { getSql } from "@/lib/db/client";
import { loadKpis } from "@/lib/db/kpis";
import { handle, invalid, json } from "@/lib/server/http";

/** GET /api/kpis?window=24h — every number says whether it is measured or simulated. */
export const GET = handle(async (request: Request) => {
  const q = KpisQuery.safeParse(Object.fromEntries(new URL(request.url).searchParams));
  if (!q.success) return invalid(q.error);
  return json(await loadKpis(getSql(), q.data.window));
});
