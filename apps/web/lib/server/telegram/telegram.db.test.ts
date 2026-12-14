import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { getSql } from "@/lib/db/client";
import { createRequest } from "@/lib/db/create-request";
import { getRequestState } from "@/lib/db/requests";
import { intakeDeps } from "../engine";
import { setTelegramTransport } from "./api";
import { handleUpdate, type TgUpdate } from "./inbound";
import { inviteCode, readInvite } from "./links";

const sql = getSql();
const BUYER = "org_demo_01";
const BUYER_CHAT = 910001;
const SUPPLIER_CHAT = 920001;
const sent: { method: string; body: Record<string, unknown> }[] = [];
let updateId = 9_100_000;
let supplierOrg = "";
const requests: string[] = [];
/** Requests that existed before the run (the seed): cleanup never touches them. */
let existing = new Set<string>();
const orgsBefore = new Map<string, { contact_via: string; fills: number; trust_score: number }>();

const msg = (chat: number, text: string): TgUpdate => ({
  update_id: ++updateId,
  message: { message_id: updateId, chat: { id: chat }, text },
});
const tap = (chat: number, data: string): TgUpdate => ({
  update_id: ++updateId,
  callback_query: {
    id: `cb${updateId}`,
    data,
    from: { id: chat },
    message: { chat: { id: chat } },
  },
});
const to = (chat: number) =>
  sent.filter((s) => s.method === "sendMessage" && s.body.chat_id === String(chat));
const lastTo = (chat: number) =>
  to(chat).at(-1)?.body as
    | {
        text: string;
        reply_markup?: { inline_keyboard: { text: string; callback_data: string }[][] };
      }
    | undefined;
/** Newest request this run created (the seed has demo requests dated in the future). */
const newRequests = async () =>
  (await sql`select id from requests where buyer_org_id = ${BUYER} order by created_at desc, id`)
    .map((r) => r.id as string)
    .filter((id) => !existing.has(id) && !requests.includes(id));
const latestRequest = async () => (await newRequests())[0]!;

beforeAll(async () => {
  process.env.TELEGRAM_BOT_TOKEN = "test-token";
  setTelegramTransport(async (method, body) => {
    sent.push({ method, body });
    return {};
  });
  existing = new Set((await sql`select id from requests`).map((r) => r.id as string));
  // Pick the supplier Purza would ping first for the demo request.
  const dry = await createRequest(
    sql,
    {
      buyerOrgId: BUYER,
      raw: { kind: "text", text: "SKF 6205 2rs bearing 2 pcs line band hai Hingna" },
    },
    intakeDeps(sql),
  );
  if (!dry.ok) throw new Error(dry.message);
  const state = (await getRequestState(sql, dry.id))!;
  supplierOrg = state.candidates.find((c) => c.ring === 1)!.orgId;
  await sql`delete from requests where id = ${dry.id}`;
  for (const id of [BUYER, supplierOrg]) {
    const [o] =
      await sql`select contact_via::text as contact_via, fills, trust_score from orgs where id = ${id}`;
    orgsBefore.set(id, o as never);
  }
});

afterAll(async () => {
  for (const [id, o] of orgsBefore) {
    await sql`update orgs set contact_via = ${o.contact_via}::contact_channel, fills = ${o.fills},
              trust_score = ${o.trust_score} where id = ${id}`;
  }
  await sql`delete from channel_links where chat_id in ${sql([String(BUYER_CHAT), String(SUPPLIER_CHAT), "930001"])}`;
  await sql`delete from telegram_updates where update_id > 9100000`;
  const ids = (await sql`select id from requests`)
    .map((r) => r.id as string)
    .filter((id) => !existing.has(id));
  if (ids.length) await sql`delete from requests where id in ${sql(ids)}`;
  setTelegramTransport(null);
  delete process.env.TELEGRAM_BOT_TOKEN;
  await sql.end();
});

describe("telegram bot (DB, fake Telegram API)", () => {
  it("signs invites and refuses forged ones", () => {
    const code = inviteCode("org_demo_07", "supplier");
    expect(code.length).toBeLessThanOrEqual(64);
    expect(code).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(readInvite(code)).toEqual({ orgId: "org_demo_07", role: "supplier" });
    expect(readInvite(code.replace("org_demo_07", "org_demo_08"))).toBeNull();
  });

  it("links chats only through a valid invite", async () => {
    await handleUpdate(sql, msg(930001, "/start s-org_demo_02-AAAAAAAAAA"));
    expect(lastTo(930001)?.text).toMatch(/invite link/);
    await handleUpdate(sql, msg(930001, "SKF 6205"));
    expect(lastTo(930001)?.text).toMatch(/isn't linked/);

    await handleUpdate(sql, msg(BUYER_CHAT, `/start ${inviteCode(BUYER, "buyer")}`));
    expect(lastTo(BUYER_CHAT)?.text).toMatch(/^Welcome/);
    await handleUpdate(sql, msg(SUPPLIER_CHAT, `/start ${inviteCode(supplierOrg, "supplier")}`));
    expect(lastTo(SUPPLIER_CHAT)?.text).toMatch(/You'll get part requests here/);
  });

  it("runs a request between two phones: ping → price → offer → accept → code → done", async () => {
    const u = msg(BUYER_CHAT, "SKF 6205 2rs bearing 2 pcs line band hai Hingna");
    await handleUpdate(sql, u);
    await handleUpdate(sql, u); // Telegram retry: handled once
    const fresh = await newRequests();
    expect(fresh).toHaveLength(1);
    const id = fresh[0]!;
    requests.push(id);
    expect(lastTo(BUYER_CHAT)?.text).toMatch(/^Got it .*Asking \d+ shops/);

    const ping = lastTo(SUPPLIER_CHAT)!;
    expect(ping.text).toMatch(/Need: 2 ×/);
    expect(ping.reply_markup?.inline_keyboard[0]![0]!.callback_data).toBe(`rep:${id}:1`);

    await handleUpdate(sql, msg(SUPPLIER_CHAT, "haan hai 420"));
    const offer = lastTo(BUYER_CHAT)!;
    expect(offer.text).toMatch(/New offer .*₹420 each/);
    const accept = offer.reply_markup!.inline_keyboard[0]![0]!.callback_data;
    expect(accept).toMatch(/^acc:off_/);
    expect(
      sent.some((s) => s.method === "sendMessage" && JSON.stringify(s.body).includes(supplierOrg)),
    ).toBe(false);

    await handleUpdate(sql, tap(BUYER_CHAT, accept));
    expect(sent.some((s) => s.method === "answerCallbackQuery")).toBe(true);
    const code = /code is (\d{6})/.exec(lastTo(BUYER_CHAT)!.text)![1]!;
    expect(lastTo(SUPPLIER_CHAT)?.text).toMatch(/accepted your offer/);

    await handleUpdate(sql, msg(SUPPLIER_CHAT, code === "000000" ? "111111" : "000000"));
    expect(lastTo(SUPPLIER_CHAT)?.text).toMatch(/code is wrong/);
    await handleUpdate(sql, msg(SUPPLIER_CHAT, code));
    expect((await getRequestState(sql, id))!.request.status).toBe("done");
    expect(lastTo(BUYER_CHAT)?.text).toMatch(/Handover done/);
  });

  it("asks the buyer one question with buttons and searches after the tap", async () => {
    await handleUpdate(sql, msg(BUYER_CHAT, "6205 bearing chahiye"));
    const id = await latestRequest();
    requests.push(id);
    const q = lastTo(BUYER_CHAT)!;
    expect(q.reply_markup?.inline_keyboard[0]![0]!.callback_data).toBe("ans:1");
    await handleUpdate(sql, tap(BUYER_CHAT, "ans:1"));
    expect((await getRequestState(sql, id))!.request.status).toBe("searching");
    expect(lastTo(BUYER_CHAT)?.text).toMatch(/^Got it .*Asking \d+ shops/);
  });

  it("tells a supplier when nothing is open for them", async () => {
    await sql`update request_candidates set reply = 'dont_have' where org_id = ${supplierOrg} and reply is null`;
    await sql`update requests set status = 'failed' where id in ${sql(requests)} and status in ('searching', 'offers')`;
    await handleUpdate(sql, msg(SUPPLIER_CHAT, "450"));
    expect(lastTo(SUPPLIER_CHAT)?.text).toMatch(/No open request/);
  });
});
