import { OrgsQuery } from "@purza/shared";
import { getSql } from "@/lib/db/client";
import { listOrgs } from "@/lib/db/orgs";
import { handle, invalid, json } from "@/lib/server/http";

export const GET = handle(async (request: Request) => {
  const q = OrgsQuery.safeParse(Object.fromEntries(new URL(request.url).searchParams));
  if (!q.success) return invalid(q.error);
  return json(await listOrgs(getSql(), q.data.cluster));
});
