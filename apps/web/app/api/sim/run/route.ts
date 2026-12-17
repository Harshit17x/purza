import { SimRunBody, SimRunResponse, type SimScenarioId } from "@purza/shared";
import { getSql } from "@/lib/db/client";
import { createRequest } from "@/lib/db/create-request";
import { intakeDeps } from "@/lib/server/engine";
import { startRequest } from "@/lib/server/loop";
import {
  apiError,
  handle,
  invalid,
  json,
  readJson,
  simDisabled,
  simEnabled,
} from "@/lib/server/http";
import { simRunsAvailable, tooManyRuns } from "@/lib/server/sandbox";

/** Scenario scripts: the buyer's message. Supplier behaviour lives in core/sim. */
const SCENARIOS: Partial<Record<SimScenarioId, { buyer: string; text: string; minutes: number }>> =
  {
    "hingna-bearing": {
      buyer: "org_demo_01",
      text: "SKF 6205 2rs bearing 2 pcs line band hai Hingna",
      minutes: 25,
    },
    "no-reply-escalation": {
      buyer: "org_demo_01",
      text: "6205 2rs bearing 2 pcs urgent",
      minutes: 25,
    },
    "equivalent-only": {
      buyer: "org_demo_01",
      text: "SKF 6205 2rs bearing 2 pcs, equivalent chalega",
      minutes: 25,
    },
  };

/**
 * POST /api/sim/run — starts a scripted breakdown on the real engine. Simulated suppliers reply on
 * the scenario clock; poll GET /api/requests/:id (or /events) to watch it move.
 */
export const POST = handle(async (request: Request) => {
  if (!simEnabled()) return simDisabled();
  const body = SimRunBody.safeParse((await readJson(request)) ?? {});
  if (!body.success) return invalid(body.error);
  const sc = SCENARIOS[body.data.scenario];
  if (!sc) return apiError(400, "validation", `Scenario ${body.data.scenario} is not live yet`);
  const sql = getSql();
  if (!(await simRunsAvailable(sql, request))) return tooManyRuns();
  const now = new Date();
  const created = await createRequest(
    sql,
    {
      buyerOrgId: sc.buyer,
      raw: { kind: "text", text: sc.text },
      urgency: "line_down",
      downtimeCostPerHrPaise: 4_000_000,
    },
    intakeDeps(sql),
    { now, clockSpeed: body.data.speed, simScenario: body.data.scenario },
  );
  if (!created.ok) return apiError(404, created.code, created.message);
  await startRequest(sql, created.id, created.status, now);
  return json(
    SimRunResponse.parse({
      runId: created.id,
      scenario: body.data.scenario,
      requestId: created.id,
      startedAt: now.toISOString(),
      durationMs: Math.round((sc.minutes * 60_000) / body.data.speed),
    }),
    201,
  );
});
