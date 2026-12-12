import { CreateRequestBody } from "@purza/shared";
import { getSql } from "@/lib/db/client";
import { createRequest } from "@/lib/db/create-request";
import { getRequestState } from "@/lib/db/requests";
import { intakeDeps } from "@/lib/server/engine";
import { apiError, handle, invalid, json } from "@/lib/server/http";

/**
 * POST /api/requests (JSON). Multipart voice/photo upload needs media storage and lands with the
 * orchestrator; until then a voice/photo request must carry raw.mediaUrl.
 */
export const POST = handle(async (request: Request) => {
  if (!request.headers.get("content-type")?.includes("application/json")) {
    return apiError(400, "validation", "Send application/json; multipart upload is not live yet");
  }
  const body = CreateRequestBody.safeParse(await request.json().catch(() => undefined));
  if (!body.success) return invalid(body.error);
  const sql = getSql();
  const created = await createRequest(sql, body.data, intakeDeps(sql));
  if (!created.ok) return apiError(404, created.code, created.message);
  return json(await getRequestState(sql, created.id), 201);
});
