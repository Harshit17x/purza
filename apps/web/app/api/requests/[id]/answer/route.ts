import { AnswerBody } from "@purza/shared";
import { getSql } from "@/lib/db/client";
import { getRequestState } from "@/lib/db/requests";
import { intakeDeps } from "@/lib/server/engine";
import { handle, invalid, json, loopError, readJson } from "@/lib/server/http";
import { answerQuestion } from "@/lib/server/loop";
import { isSimRun, notSimulated } from "@/lib/server/sandbox";

/** POST /api/requests/:id/answer — the buyer answers the open question (simulation runs only). */
export const POST = handle(
  async (request: Request, ctx: RouteContext<"/api/requests/[id]/answer">) => {
    const { id } = await ctx.params;
    const body = AnswerBody.safeParse(await readJson(request));
    if (!body.success) return invalid(body.error);
    const sql = getSql();
    if (!(await isSimRun(sql, id))) return notSimulated("request");
    const res = await answerQuestion(
      sql,
      id,
      body.data.questionId,
      body.data.answer,
      intakeDeps(sql),
    );
    if (!res.ok) return loopError(res);
    return json(await getRequestState(sql, id));
  },
);
