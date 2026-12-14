import { afterAll, describe, expect, it } from "vitest";
import { PurzaEvent } from "@purza/shared";
import { getSql } from "@/lib/db/client";
import { createRequest } from "@/lib/db/create-request";
import { getRequestState } from "@/lib/db/requests";
import { intakeDeps } from "../engine";
import { eventsAfter } from "../events";
import {
  acceptOffer,
  answerQuestion,
  confirmHandover,
  recordReply,
  requestPrice,
  startRequest,
  tick,
} from "../loop";

const sql = getSql();
const BUYER = "org_demo_01";
const created: string[] = [];
/** Orgs whose trust a handover changed: restored after the run so the seed stays as the fixtures. */
const touched = new Map<string, { fills: number; trust_score: number }>();
const t0 = new Date("2026-12-14T08:40:00Z");
const at = (min: number) => new Date(t0.getTime() + min * 60_000);

afterAll(async () => {
  for (const [id, t] of touched) {
    await sql`update orgs set fills = ${t.fills}, trust_score = ${t.trust_score} where id = ${id}`;
  }
  if (created.length) await sql`delete from requests where id in ${sql(created)}`;
  await sql.end();
});

async function start(text: string, scenario?: "hingna-bearing" | "no-reply-escalation") {
  const res = await createRequest(
    sql,
    { buyerOrgId: BUYER, raw: { kind: "text", text }, urgency: "line_down" },
    intakeDeps(sql),
    { now: t0, ...(scenario ? { simScenario: scenario } : {}) },
  );
  if (!res.ok) throw new Error(res.message);
  created.push(res.id);
  await startRequest(sql, res.id, res.status, t0);
  return res.id;
}

const messages = (id: string) =>
  sql`select org_id, direction, body from messages where request_id = ${id} order by id`;

describe("live loop (DB)", () => {
  it("runs a breakdown end to end: ping → replies → offers → accept → OTP handover", async () => {
    const id = await start("SKF 6205 2rs bearing 2 pcs line band hai Hingna", "hingna-bearing");

    let s = (await getRequestState(sql, id))!;
    expect(s.request.status).toBe("searching");
    const ring1 = s.candidates.filter((c) => c.ring === 1);
    expect(ring1.length).toBeGreaterThan(0);
    expect(ring1.every((c) => c.pingedAt)).toBe(true);
    expect(s.candidates.filter((c) => c.ring > 1).every((c) => !c.pingedAt)).toBe(true);

    // Sim suppliers answer within ~5 scenario minutes.
    await tick(sql, at(4.9), id);
    s = (await getRequestState(sql, id))!;
    expect(s.request.status).toBe("offers");
    expect(s.offers.length).toBeGreaterThan(0);
    expect(s.offers.every((o) => !o.orgRevealed)).toBe(true);
    const scores = s.offers.map((o) => o.score);
    expect(scores).toEqual([...scores].sort((a, b) => b - a));

    // With an offer in hand the loop does not escalate.
    await tick(sql, at(12), id);
    s = (await getRequestState(sql, id))!;
    expect(s.candidates.filter((c) => c.ring === 3).every((c) => !c.pingedAt)).toBe(true);

    const best = s.offers.find((o) => o.pricePaise && o.partTier === "exact")!;
    const acc = await acceptOffer(sql, best.id, "pickup", at(13));
    expect(acc).toMatchObject({ ok: true });
    expect((await acceptOffer(sql, best.id, "pickup", at(13))).ok).toBe(false); // already taken
    s = (await getRequestState(sql, id))!;
    expect(s.request.status).toBe("fulfilling");
    expect(s.offers.find((o) => o.id === best.id)?.orgRevealed?.name).toBeTruthy();
    expect(s.offers.filter((o) => o.id !== best.id).every((o) => o.status === "released")).toBe(
      true,
    );
    expect(s.fulfilment).toMatchObject({ mode: "pickup", status: "assigned", otpRequired: true });

    const buyerMsg = (await messages(id)).find((m) => !m.org_id && /handover code is/.test(m.body));
    const otp = /code is (\d{6})/.exec(buyerMsg!.body)![1]!;
    const wrong = otp === "000000" ? "111111" : "000000";
    expect(await confirmHandover(sql, id, wrong, at(30))).toMatchObject({
      ok: false,
      code: "validation",
    });

    const [org] = await sql`select fills, trust_score from orgs where id = ${best.orgId}`;
    const before = org!.fills as number;
    touched.set(best.orgId, { fills: before, trust_score: org!.trust_score });
    // The sim supplier types the code itself once the part arrives.
    await tick(sql, at(60), id);
    s = (await getRequestState(sql, id))!;
    expect(s.request.status).toBe("done");
    expect(s.fulfilment?.status).toBe("delivered");
    const [orgAfter] = await sql`select fills from orgs where id = ${best.orgId}`;
    expect(orgAfter!.fills).toBe(before + 1);
    expect(otp).toMatch(/^\d{6}$/);

    // Every event is a valid contract envelope, and the story is in order.
    const evs = (await eventsAfter(sql, id, 0)).map((e) => PurzaEvent.parse(e.event).type);
    expect(evs[0]).toBe("request.created");
    for (const t of [
      "candidate.pinged",
      "candidate.replied",
      "offer.created",
      "offer.accepted",
      "fulfilment.updated",
    ]) {
      expect(evs).toContain(t);
    }
    const kpis = await sql`select kind, basis from kpi_events where request_id = ${id}`;
    expect(kpis.map((k) => k.kind).sort()).toEqual(
      [
        "accepted",
        "created",
        "delivered",
        "first_confirm",
        "first_ping",
        "first_reply",
        "parsed",
      ].sort(),
    );
    expect(kpis.every((k) => k.basis === "simulated")).toBe(true);
  });

  it("escalates ring 1 → 2 → 3 when nobody answers, then times out", async () => {
    const id = await start("6205 2rs bearing 2 pcs urgent", "no-reply-escalation");
    await tick(sql, at(4), id);
    let s = (await getRequestState(sql, id))!;
    expect(s.candidates.filter((c) => c.ring === 2).every((c) => !c.pingedAt)).toBe(true);

    await tick(sql, at(5), id);
    const evs = (await eventsAfter(sql, id, 0)).map((e) => e.event);
    expect(evs.some((e) => e.type === "ring.escalated" && e.payload.ring === 2)).toBe(true);

    // Ring 2/3 sim suppliers do reply in this scenario; drop their replies to force a timeout.
    await sql`delete from sim_inbox where request_id = ${id}`;
    await tick(sql, at(10), id);
    await tick(sql, at(20), id);
    s = (await getRequestState(sql, id))!;
    expect(s.request.status).toBe("failed");
    expect(s.candidates.every((c) => c.pingedAt)).toBe(true);
  });

  it("reads hand-typed supplier replies and asks again when it cannot", async () => {
    const id = await start("SKF 6205 2rs bearing 2 pcs");
    const s = (await getRequestState(sql, id))!;
    const [a, b] = s.candidates.filter((c) => c.pingedAt);
    expect(await recordReply(sql, id, a!.orgId, "kaun bol raha?", at(1))).toMatchObject({
      outcome: "unreadable",
    });
    expect(await recordReply(sql, id, a!.orgId, "nahi hai", at(1))).toMatchObject({
      outcome: "declined",
    });
    expect(await recordReply(sql, id, b!.orgId, "NBC hai 360 rs", at(2))).toMatchObject({
      outcome: "offer",
    });
    const after = (await getRequestState(sql, id))!;
    expect(after.offers[0]).toMatchObject({
      partTier: "interchangeable",
      pricePaise: 36000,
      qty: 2,
    });
    expect((await acceptOffer(sql, after.offers[0]!.id, "pickup", at(2))).ok).toBe(false);
    const notAsked = after.candidates.find((c) => !c.pingedAt);
    if (notAsked) expect((await recordReply(sql, id, notAsked.orgId, "1", at(2))).ok).toBe(false);
  });

  it("keeps searching on partial supply, updates one offer and releases it on decline", async () => {
    const id = await start("only SKF 6205 2RS 2 pcs");
    const shop = (await getRequestState(sql, id))!.candidates.find((c) => c.pingedAt)!.orgId;
    for (const msg of ["₹420", "SKF 6205 ZZ hai ₹310", "NBC hai 360 rs", "2 pcs used 300 rs"])
      expect(await recordReply(sql, id, shop, msg, at(1))).toMatchObject({ outcome: "unreadable" });
    expect(await recordReply(sql, id, shop, "1 pc hai ₹350", at(2))).toMatchObject({
      outcome: "partial",
    });
    expect((await getRequestState(sql, id))!.request.status).toBe("searching");
    expect(await recordReply(sql, id, shop, "₹425", at(2))).toMatchObject({ outcome: "partial" });
    await recordReply(sql, id, shop, "3 pcs hai ₹420", at(3));
    await recordReply(sql, id, shop, "450.50", at(4));
    const updated = (await getRequestState(sql, id))!;
    expect(updated.offers).toHaveLength(1);
    expect(updated.offers[0]?.pricePaise).toBe(45050);
    await recordReply(sql, id, shop, "no stock ₹420", at(5));
    expect((await acceptOffer(sql, updated.offers[0]!.id, "pickup", at(6))).ok).toBe(false);
  });
  it("queues one follow-up and reprices the original simulated offer", async () => {
    const id = await start("SKF 6205 2RS 2 pcs", "hingna-bearing");
    await sql`delete from sim_inbox where request_id=${id}`;
    const shop = (await getRequestState(sql, id))!.candidates.find((c) => c.pingedAt)!.orgId;
    await recordReply(sql, id, shop, "4 pcs hai", at(1));
    const offer = (await getRequestState(sql, id))!.offers[0]!;
    expect(offer.pricePaise).toBeUndefined();
    expect((await acceptOffer(sql, offer.id, "pickup", at(1))).ok).toBe(false);
    for (let retry = 0; retry < 2; retry++)
      expect(await requestPrice(sql, offer.id, undefined, at(1))).toMatchObject({ ok: true });
    expect(await sql`select id from sim_inbox where request_id=${id}`).toHaveLength(1);
    await tick(sql, at(2), id);
    expect((await getRequestState(sql, id))!.offers).toMatchObject([
      { id: offer.id, pricePaise: 41000 },
    ]);
    expect(
      (await acceptOffer(sql, offer.id, "pickup", at(2), { expectedPricePaise: 39000 })).ok,
    ).toBe(false);
  });
  it("asks one question, takes the answer, then searches", async () => {
    const id = await start("6205 bearing chahiye");
    let s = (await getRequestState(sql, id))!;
    expect(s.request.status).toBe("needs_info");
    const q = s.request.missingQuestions[0]!;
    expect((await answerQuestion(sql, id, "q_wrong", "1", intakeDeps(sql), at(1))).ok).toBe(false);
    expect((await answerQuestion(sql, id, q.id, "1", intakeDeps(sql), at(1))).ok).toBe(true);
    s = (await getRequestState(sql, id))!;
    expect(s.request.status).toBe("searching");
    expect(s.request.parsed?.designation).toMatch(/^6205/);
    expect(s.candidates.some((c) => c.pingedAt)).toBe(true);
  });
});
