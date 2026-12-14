import { CreateRequestBody, ListRequestsQuery } from "@purza/shared";
import { getSql } from "@/lib/db/client";
import { createRequest } from "@/lib/db/create-request";
import { getRequestState, listRequests } from "@/lib/db/requests";
import { intakeDeps } from "@/lib/server/engine";
import { apiError, handle, invalid, json, readJson } from "@/lib/server/http";
import { startRequest } from "@/lib/server/loop";

/** GET /api/requests?status=&limit= — newest first. */
export const GET = handle(async (request: Request) => {
  const q = ListRequestsQuery.safeParse(Object.fromEntries(new URL(request.url).searchParams));
  if (!q.success) return invalid(q.error);
  return json({ requests: await listRequests(getSql(), q.data) });
});

/**
 * POST /api/requests (JSON): parse, store, rank, then ping ring 1 straight away.
 * Voice/photo requests carry raw.mediaUrl (channels upload the media first).
 */
export const POST = handle(async (request: Request) => {
  if (!request.headers.get("content-type")?.includes("application/json")) {
    return apiError(400, "validation", "Send application/json");
  }
  const body = CreateRequestBody.safeParse(await readJson(request));
  if (!body.success) return invalid(body.error);
  const sql = getSql();
  const created = await createRequest(sql, body.data, intakeDeps(sql));
  if (!created.ok) return apiError(404, created.code, created.message);
  await startRequest(sql, created.id, created.status);
  return json(await getRequestState(sql, created.id), 201);
});
