import ExcelJS from "exceljs";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { getSql } from "@/lib/db/client";
import { createRequest } from "@/lib/db/create-request";
import { getRequestState } from "@/lib/db/requests";
import { intakeDeps } from "../engine";
import { commitChoice, commitIngest, previewSpreadsheet, previewText } from "../ingest";
import { recordReply, startRequest } from "../loop";
import { setTelegramTransport } from "../telegram/api";
import { handleUpdate } from "../telegram/inbound";
import { inviteCode } from "../telegram/links";

const sql = getSql();
const ORG = "org_demo_30"; // a shop away from the Hingna buyer
const CHAT = 940001;
const sent: { method: string; body: Record<string, unknown> }[] = [];
let invBefore = new Set<string>();
let reqBefore = new Set<string>();
let contactBefore = "sim";

beforeAll(async () => {
  invBefore = new Set((await sql`select id from inventory`).map((r) => r.id as string));
  reqBefore = new Set((await sql`select id from requests`).map((r) => r.id as string));
  contactBefore = (await sql`select contact_via::text as c from orgs where id = ${ORG}`)[0]!.c;
  process.env.TELEGRAM_BOT_TOKEN = "test-token";
  setTelegramTransport(async (method, body) => {
    sent.push({ method, body });
    return {};
  });
});

afterAll(async () => {
  const inv = (await sql`select id from inventory`)
    .map((r) => r.id as string)
    .filter((id) => !invBefore.has(id));
  if (inv.length) await sql`delete from inventory where id in ${sql(inv)}`;
  const reqs = (await sql`select id from requests`)
    .map((r) => r.id as string)
    .filter((id) => !reqBefore.has(id));
  if (reqs.length) await sql`delete from requests where id in ${sql(reqs)}`;
  await sql`delete from ingests where org_id = ${ORG}`;
  await sql`delete from channel_links where chat_id = ${String(CHAT)}`;
  await sql`delete from telegram_updates where update_id > 9200000 and update_id < 9300000`;
  await sql`update orgs set contact_via = ${contactBefore}::contact_channel where id = ${ORG}`;
  setTelegramTransport(null);
  delete process.env.TELEGRAM_BOT_TOKEN;
  await sql.end();
});

const published = (partLike: string) => sql`
  select i.qty, i.source::text as source, i.reviewed_at from inventory i join parts p on p.id = i.part_id
  where i.org_id = ${ORG} and i.published and p.designation like ${partLike}`;

describe("stock import (DB)", () => {
  it("publishes only sure rows unless the supplier confirms the rest", async () => {
    const p = await previewText(sql, ORG, "6306 ZZ 7 nos, 6306 bearing 3, kuch bhi");
    if ("ok" in p) throw new Error(p.message);
    expect(p.rows.map((r) => r.needsReview)).toEqual([false, true, true]);
    expect(await published("6306%")).toHaveLength(0); // preview publishes nothing

    const res = await commitChoice(sql, p.ingestId, "sure");
    expect(res).toEqual({ committed: 1, skipped: 2 });
    expect(await published("6306-ZZ")).toMatchObject([{ qty: 7, reviewed_at: null }]);
    expect(await commitChoice(sql, p.ingestId, "all")).toMatchObject({ ok: false }); // only once
  });

  it("imports a spreadsheet with random headers, replacing older stock", async () => {
    const csv = Buffer.from("My Stock\nItem,Bal Qty\n6306 ZZ,9\nA40 belt,2\n");
    const p = await previewSpreadsheet(sql, ORG, { bytes: csv, name: "stock.csv" });
    if ("ok" in p) throw new Error(p.message);
    expect(p.columnMapping).toEqual({ Item: "designation", "Bal Qty": "qty" });
    await commitIngest(sql, {
      ingestId: p.ingestId,
      rows: p.rows.map((r) => ({ rowId: r.rowId, accept: true })),
    });
    expect(await published("6306-ZZ")).toMatchObject([{ qty: 9, source: "spreadsheet" }]);
  });

  it("reads Excel files", async () => {
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet("Stock");
    ws.addRow(["Particulars", "Make", "Closing"]);
    ws.addRow(["6307 2RS", "SKF", 5]);
    const bytes = Buffer.from(await wb.xlsx.writeBuffer());
    const p = await previewSpreadsheet(sql, ORG, { bytes, name: "stock.xlsx" });
    if ("ok" in p) throw new Error(p.message);
    expect(p.rows[0]).toMatchObject({
      qty: 5,
      partGuess: { designation: "6307-2RS" },
      needsReview: false,
    });
  });

  it("published stock makes the shop a strong candidate", async () => {
    const p = await previewText(sql, ORG, "6205 2RS 6 nos");
    if ("ok" in p) throw new Error(p.message);
    await commitChoice(sql, p.ingestId, "sure");
    const r = await createRequest(
      sql,
      { buyerOrgId: "org_demo_01", raw: { kind: "text", text: "SKF 6205 2rs bearing 2 pcs" } },
      intakeDeps(sql),
    );
    if (!r.ok) throw new Error(r.message);
    const c = (await getRequestState(sql, r.id))!.candidates.find((x) => x.orgId === ORG);
    expect(c?.reasons.some((x) => x.signal === "fresh_stock")).toBe(true);
    expect(c!.pHas).toBeGreaterThan(0.85);
  });

  it("learns from replies: 'have' confirms stock, 'don't have' empties it", async () => {
    const r = await createRequest(
      sql,
      { buyerOrgId: "org_demo_01", raw: { kind: "text", text: "6308 ZZ bearing 1 pc" } },
      intakeDeps(sql),
    );
    if (!r.ok) throw new Error(r.message);
    await startRequest(sql, r.id, r.status);
    const pinged = (await getRequestState(sql, r.id))!.candidates.filter((c) => c.pingedAt);
    const [yes, no] = pinged;
    await recordReply(sql, r.id, yes!.orgId, "haan hai 2 pcs");
    const learned = await sql`
      select qty, source::text as source from inventory where org_id = ${yes!.orgId} and published
        and part_id = (select canonical_part_id from requests where id = ${r.id})`;
    expect(learned).toMatchObject([{ qty: 2, source: "confirmed_reply" }]);
    if (no) {
      await recordReply(sql, r.id, no.orgId, "nahi");
      expect(
        await sql`select 1 from inventory where org_id = ${no.orgId} and published and qty > 0
        and part_id = (select canonical_part_id from requests where id = ${r.id})`,
      ).toHaveLength(0);
    }
  });

  it("works from Telegram: /stock → preview with buttons → publish", async () => {
    await handleUpdate(sql, {
      update_id: 9_200_001,
      message: { message_id: 1, chat: { id: CHAT }, text: `/start ${inviteCode(ORG, "supplier")}` },
    });
    await handleUpdate(sql, {
      update_id: 9_200_002,
      message: { message_id: 2, chat: { id: CHAT }, text: "/stock 6309 ZZ 4 nos, 6309 bearing 2" },
    });
    const preview = sent.filter((s) => s.body.chat_id === String(CHAT)).at(-1)!.body as {
      text: string;
      reply_markup: { inline_keyboard: { callback_data: string }[][] };
    };
    // "6309 bearing" has no seal type: it can't be one catalogue part, so it is not publishable.
    expect(preview.text).toMatch(/✅ 1 sure · ⚠️ 0 to check · ❓ 1 unclear/);
    expect(preview.text).toContain("❓ 6309 × 2");
    const buttons = preview.reply_markup.inline_keyboard.map((row) => row[0]!.callback_data);
    expect(buttons).toHaveLength(2); // publish sure + cancel
    expect(buttons[0]).toMatch(/^stk:ing_\w+:sure$/);
    await handleUpdate(sql, {
      update_id: 9_200_003,
      callback_query: {
        id: "cb",
        data: buttons[0]!,
        from: { id: CHAT },
        message: { chat: { id: CHAT } },
      },
    });
    const last = sent.filter((s) => s.body.chat_id === String(CHAT)).at(-1)!.body.text as string;
    expect(last).toMatch(/^Published 1 item\./);
    expect(await published("6309-ZZ")).toMatchObject([{ qty: 4 }]);
  });
});
