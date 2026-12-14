import { z } from "zod";
import { command, fresh, transition, type Workspace } from "@/lib/workshop";
import { getSql } from "@/lib/db/client";
import { apiError, handle, json, readJson, simDisabled, simEnabled } from "@/lib/server/http";

const body = z.object({
  id: z.uuid(),
  revision: z.number().int().nonnegative(),
  action: command.optional(),
});
/** Only fictional demo data. Row locks and revisions prevent double submission across tabs. */
export const POST = handle(async (req: Request) => {
  if (!simEnabled()) return simDisabled();
  const input = body.safeParse(await readJson(req));
  if (!input.success)
    return apiError(400, "validation", "Check the part, quantity and unit price.");
  const { id, revision, action } = input.data;
  const sql = getSql();
  return sql.begin(async (tx) => {
    await tx`insert into demo_workspaces(id,snapshot) values(${id},${tx.json(fresh() as never)}) on conflict do nothing`;
    const [row] = await tx`select snapshot from demo_workspaces where id=${id} for update`;
    const state = row!.snapshot as Workspace;
    if (!action) return json(state);
    if (revision !== state.revision)
      return json(
        { state, message: "This demo changed in another tab. Review the latest values." },
        409,
      );
    let next: Workspace;
    try {
      next = transition(state, action);
    } catch (e) {
      return apiError(400, "validation", (e as Error).message);
    }
    await tx`update demo_workspaces set revision=${next.revision}, snapshot=${tx.json(next as never)},updated_at=now() where id=${id}`;
    return json(next);
  });
});
