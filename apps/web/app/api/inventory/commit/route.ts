import { IngestCommitBody } from "@purza/shared";
import { getSql } from "@/lib/db/client";
import {
  apiError,
  handle,
  invalid,
  json,
  readJson,
  simDisabled,
  simEnabled,
} from "@/lib/server/http";
import { commitIngest } from "@/lib/server/ingest";
import { isSimIngest, notSimulated } from "@/lib/server/sandbox";

/** POST /api/inventory/commit — publish the accepted rows of a preview (sim mode over HTTP). */
export const POST = handle(async (request: Request) => {
  if (!simEnabled()) return simDisabled();
  const body = IngestCommitBody.safeParse(await readJson(request));
  if (!body.success) return invalid(body.error);
  const sql = getSql();
  if (!(await isSimIngest(sql, body.data.ingestId))) return notSimulated("import");
  const res = await commitIngest(sql, body.data);
  if ("ok" in res) return apiError(res.code === "not_found" ? 404 : 400, res.code, res.message);
  return json(res);
});
