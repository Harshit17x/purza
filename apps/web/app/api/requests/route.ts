import { CreateRequestBody, ListRequestsQuery } from "@purza/shared";
import { getSql } from "@/lib/db/client";
import { createRequest } from "@/lib/db/create-request";
import { getRequestState, listRequests } from "@/lib/db/requests";
import { intakeDeps } from "@/lib/server/engine";
import {
  apiError,
  handle,
  invalid,
  json,
  readJson,
  simDisabled,
  simEnabled,
} from "@/lib/server/http";
import { startRequest } from "@/lib/server/loop";
import { simRunsAvailable, tooManyRuns } from "@/lib/server/sandbox";

/** GET /api/requests?status=&limit= — sandbox requests, newest first. */
export const GET = handle(async (request: Request) => {
  const q = ListRequestsQuery.safeParse(Object.fromEntries(new URL(request.url).searchParams));
  if (!q.success) return invalid(q.error);
  return json({ requests: await listRequests(getSql(), q.data, { simOnly: true }) });
});

/**
 * POST /api/requests (JSON): parse, store, rank, then ping ring 1 straight away.
 * There is no buyer login over HTTP, so this runs as a simulation (fictional shops answer and no
 * real chat is contacted). Real buyers post through Telegram. Voice/photo media must be inline
 * (data: URLs); the server never fetches a URL it was handed.
 */
export const POST = handle(async (request: Request) => {
  if (!simEnabled()) return simDisabled();
  if (!request.headers.get("content-type")?.includes("application/json")) {
    return apiError(400, "validation", "Send application/json");
  }
  const body = CreateRequestBody.safeParse(await readJson(request));
  if (!body.success) return invalid(body.error);
  if (body.data.raw.mediaUrl && !body.data.raw.mediaUrl.startsWith("data:"))
    return apiError(400, "validation", "Send media inline as a data: URL");
  const sql = getSql();
  if (!(await simRunsAvailable(sql, request))) return tooManyRuns();
  const created = await createRequest(sql, body.data, intakeDeps(sql), {
    simScenario: "api",
    // A simulated hour in six minutes, so an API run reaches delivery while someone watches.
    clockSpeed: 10,
  });
  if (!created.ok) return apiError(404, created.code, created.message);
  await startRequest(sql, created.id, created.status);
  return json(await getRequestState(sql, created.id), 201);
});
