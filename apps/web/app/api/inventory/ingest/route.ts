import { IngestTextBody } from "@purza/shared";
import { z } from "zod";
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
import {
  previewRegister,
  previewSpreadsheet,
  previewText,
  type IngestError,
} from "@/lib/server/ingest";
import { isSimOrg, notSimulated } from "@/lib/server/sandbox";

const MAX_BYTES = 10 * 1024 * 1024;
const fail = (e: IngestError) =>
  apiError({ validation: 400, not_found: 404, upstream_timeout: 504 }[e.code], e.code, e.message);

/**
 * POST /api/inventory/ingest — preview a stock import; nothing is published.
 * JSON IngestTextBody, or multipart with kind (csv | photo), orgId and file.
 * Over HTTP this is a sim-mode tool (there is no supplier login yet); real suppliers import
 * through their linked Telegram chat, so only fictional shops are accepted here.
 */
export const POST = handle(async (request: Request) => {
  if (!simEnabled()) return simDisabled();
  const sql = getSql();
  const type = request.headers.get("content-type") ?? "";
  if (type.includes("application/json")) {
    const body = IngestTextBody.safeParse(await readJson(request));
    if (!body.success) return invalid(body.error);
    if (!(await isSimOrg(sql, body.data.orgId))) return notSimulated("shop");
    const p = await previewText(sql, body.data.orgId, body.data.text);
    return "ok" in p ? fail(p) : json(p);
  }
  if (!type.includes("multipart/form-data"))
    return apiError(400, "validation", "Send JSON or multipart");
  const form = await request.formData();
  const meta = z
    .object({ kind: z.enum(["csv", "photo"]), orgId: z.string().min(1) })
    .safeParse({ kind: form.get("kind"), orgId: form.get("orgId") });
  if (!meta.success) return invalid(meta.error);
  if (!(await isSimOrg(sql, meta.data.orgId))) return notSimulated("shop");
  const file = form.get("file");
  if (!(file instanceof File) || file.size === 0)
    return apiError(400, "validation", "file is required");
  if (file.size > MAX_BYTES) return apiError(400, "validation", "File too large (10 MB max)");
  const bytes = Buffer.from(await file.arrayBuffer());
  const p =
    meta.data.kind === "csv"
      ? await previewSpreadsheet(sql, meta.data.orgId, { bytes, name: file.name })
      : await previewRegister(
          sql,
          meta.data.orgId,
          `data:${file.type || "image/jpeg"};base64,${bytes.toString("base64")}`,
        );
  return "ok" in p ? fail(p) : json(p);
});
