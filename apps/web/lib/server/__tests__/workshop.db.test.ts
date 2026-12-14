import { afterAll, describe, it, expect } from "vitest";
import { getSql } from "@/lib/db/client";
import { POST } from "@/app/api/workshop/route";
import { itemFrom, type Command } from "@/lib/workshop";
const sql = getSql(),
  id = crypto.randomUUID(),
  prior = process.env.SIM_MODE;

afterAll(async () => {
  if (prior === undefined) delete process.env.SIM_MODE;
  else process.env.SIM_MODE = prior;
  await sql`delete from demo_workspaces where id=${id}`;
  await sql.end();
});
function act(revision: number, action?: Command) {
  return POST(
    new Request("http://localhost/api/workshop", {
      method: "POST",
      body: JSON.stringify({ id, revision, action }),
    }),
  );
}
describe("demo workshop persistence", () => {
  it("serialises concurrent writes and returns the current state on a conflict", async () => {
    process.env.SIM_MODE = "1";
    const item = itemFrom("SKF 6205-2RS", 4)!;
    const publish: Command = { kind: "publish", items: [item] };
    const attempts = await Promise.all([act(0, publish), act(0, publish)]);
    expect(attempts.map((r) => r.status).sort()).toEqual([200, 409]);
    const state = await (await act(0)).json();
    expect(state.revision).toBe(1);
    expect(state.inventory[item.part].qty).toBe(4);
    expect((await act(1, { kind: "handover", code: "000000" })).status).toBe(400);
    expect((await (await act(0)).json()).revision).toBe(1);
  });
  it("is inactive when simulation is disabled", async () => {
    process.env.SIM_MODE = "0";
    expect((await act(0)).status).toBe(403);
  });
});
