import { shortRef } from "@purza/core";
import { flushMessages } from "../channels";
import type { RawInput } from "@purza/shared";
import type { Sql } from "@/lib/db/client";
import { createRequest } from "@/lib/db/create-request";
import { intakeDeps } from "../engine";
import { acceptOffer, answerQuestion, recordReply, requestPrice, startRequest } from "../loop";
import type { IngestPreview } from "@purza/shared";
import {
  commitChoice,
  previewRegister,
  previewSpreadsheet,
  previewSummary,
  previewText,
  type IngestError,
} from "../ingest";
import { transcriber } from "../llm";
import { downloadFile, sendText, tg, type Buttons } from "./api";
import { linkChat, linkOf, readInvite } from "./links";

/**
 * Inbound Telegram updates. Buyers send a part request (text, photo or voice) and tap Accept;
 * suppliers tap Have / Don't have, type a price, and type the handover code. Every update is
 * handled once (Telegram retries), and nothing here throws back to the webhook.
 */

export interface TgUpdate {
  update_id: number;
  message?: {
    message_id: number;
    chat: { id: number };
    text?: string;
    caption?: string;
    photo?: { file_id: string; file_size?: number }[];
    voice?: { file_id: string };
    audio?: { file_id: string };
    document?: { file_id: string; file_name?: string; file_size?: number };
  };
  callback_query?: {
    id: string;
    data?: string;
    message?: { chat: { id: number } };
    from: { id: number };
  };
}

/** Demo buyer used by a plain /start, only in simulation mode. */
const DEMO_BUYER = "org_demo_01";

const BUYER_HELP =
  'Send me the part you need — type it ("SKF 6205 2RS bearing 2 pcs, line band hai"), send a photo of the old part, or a voice note. I\'ll ask nearby shops and send you offers.';
const SUPPLIER_HELP =
  "You'll get part requests here. Tap ✅ Have it / ❌ Don't have, or just send your price (e.g. 450). At handover, type the 6-digit code the buyer gives you.\n\nTo list your stock: send /stock followed by your items (\"6205 ZZ 12, A38 belt 4\"), a photo of your stock register, an Excel/CSV file, or a voice note.";

export async function handleUpdate(sql: Sql, u: TgUpdate, now = new Date()): Promise<void> {
  const fresh = await sql`
    insert into telegram_updates (update_id) values (${u.update_id}) on conflict do nothing returning update_id`;
  if (!fresh.length) return;
  if (u.callback_query) await onButton(sql, u.callback_query, now);
  else if (u.message) await onMessage(sql, u.message, now);
  await flushMessages(sql);
}

async function onMessage(sql: Sql, m: NonNullable<TgUpdate["message"]>, now: Date) {
  const chatId = String(m.chat.id);
  const text = (m.text ?? m.caption ?? "").trim();

  if (text.startsWith("/start")) {
    const code = text.slice("/start".length).trim();
    const invite = code ? readInvite(code) : null;
    if (invite) {
      await linkChat(sql, chatId, invite.orgId, invite.role);
      const [org] = await sql`select name from orgs where id = ${invite.orgId}`;
      await sendText(
        chatId,
        `Welcome, ${org?.name ?? "friend"}! ${invite.role === "buyer" ? BUYER_HELP : SUPPLIER_HELP}`,
      );
    } else if (!code && process.env.SIM_MODE === "1") {
      await linkChat(sql, chatId, DEMO_BUYER, "buyer");
      await sendText(chatId, `Demo mode: you are the Hingna factory buyer. ${BUYER_HELP}`);
    } else {
      await sendText(
        chatId,
        "Hi! Purza needs an invite link to know which shop or factory you are. Ask the Purza team for yours.",
      );
    }
    return;
  }

  const link = await linkOf(sql, chatId);
  if (!link) {
    await sendText(chatId, "This chat isn't linked yet. Open your Purza invite link first.");
    return;
  }
  if (text === "/help") {
    await sendText(chatId, link.role === "buyer" ? BUYER_HELP : SUPPLIER_HELP);
    return;
  }
  if (link.role === "supplier") {
    if (
      m.photo?.length ||
      m.document ||
      m.voice ||
      m.audio ||
      /^(\/stock\b|stock\s*:)/i.test(text)
    ) {
      return stockMessage(sql, chatId, link.orgId, m, text);
    }
    return supplierMessage(sql, chatId, link.orgId, text, now);
  }
  return buyerMessage(sql, chatId, link.orgId, m, text, now);
}

async function buyerMessage(
  sql: Sql,
  chatId: string,
  orgId: string,
  m: NonNullable<TgUpdate["message"]>,
  text: string,
  now: Date,
) {
  if (text === "/status") {
    const [r] = await sql`
      select status::text as status, raw->>'text' as text from requests
      where buyer_org_id = ${orgId} order by created_at desc limit 1`;
    await sendText(
      chatId,
      r ? `Latest request: "${r.text ?? "photo/voice"}" — ${r.status}.` : "No requests yet.",
    );
    return;
  }

  // An open question takes the reply as its answer.
  const media = m.photo?.length || m.voice || m.audio;
  if (!media && text) {
    const [open] = await sql`
      select id, missing_questions from requests
      where buyer_org_id = ${orgId} and buyer_chat_id=${chatId} and status = 'needs_info' and created_at > ${new Date(now.getTime() - 86_400_000)}
      order by created_at desc limit 1`;
    const q = open?.missing_questions?.[0];
    if (open && q && !text.startsWith("/new")) {
      const res = await answerQuestion(sql, open.id, q.id, text, intakeDeps(sql), now);
      if (!res.ok)
        await sendText(chatId, "Sorry, that didn't work. Send the part again to start over.");
      return;
    }
  }

  const body = text.replace(/^\/new\s*/, "");
  let raw: RawInput;
  if (m.photo?.length) {
    const biggest = m.photo.at(-1)!;
    raw = {
      kind: "photo",
      mediaUrl: `tg://file/${biggest.file_id}`,
      ...(body ? { text: body } : {}),
    };
  } else if (m.voice || m.audio) {
    raw = { kind: "voice", mediaUrl: `tg://file/${(m.voice ?? m.audio)!.file_id}` };
  } else if (body) {
    raw = { kind: "text", text: body };
  } else {
    await sendText(chatId, BUYER_HELP);
    return;
  }
  const created = await createRequest(sql, { buyerOrgId: orgId, raw }, intakeDeps(sql), { now });
  if (!created.ok) {
    await sendText(chatId, "Sorry, I couldn't start that request. Please try again.");
    return;
  }
  await sql`update requests set buyer_chat_id=${chatId} where id=${created.id}`;
  await startRequest(sql, created.id, created.status, now);
}

async function supplierMessage(sql: Sql, chatId: string, orgId: string, text: string, now: Date) {
  if (!text) {
    await sendText(chatId, "Please reply in text: 1 = have it, 2 = don't have, or your price.");
    return;
  }
  // The handover code belongs to the request this supplier is delivering.
  if (/^\d{6}$/.test(text)) {
    const [f] = await sql`
      select f.request_id from fulfilments f join offers o on o.id = f.offer_id
      where o.org_id = ${orgId} and f.status <> 'delivered'
          and exists(select 1 from messages m where m.request_id=f.request_id and m.org_id=o.org_id and m.channel='telegram') order by f.created_at desc limit 1`;
    if (f) {
      const res = await recordReply(sql, f.request_id, orgId, text, now);
      if (!res.ok)
        await sendText(
          chatId,
          res.code === "validation"
            ? "That code is wrong. Check with the buyer and try again."
            : res.message,
        );
      return;
    }
  }
  const open = await sql`
    select c.request_id from request_candidates c join requests r on r.id = c.request_id
    where c.org_id = ${orgId} and c.pinged_at is not null and r.status in ('searching', 'offers') and r.sim_scenario is null
    and exists(select 1 from messages m where m.request_id=r.id and m.org_id=c.org_id and m.direction='out' and m.channel='telegram')
    order by c.pinged_at desc`;
  const named = open.find((row) => text.toUpperCase().startsWith(shortRef(row.request_id) + " "));
  if (!named && open.length > 1) {
    await sendText(
      chatId,
      "Which request? Send its reference before your reply, e.g. " +
        shortRef(open[0]!.request_id) +
        " 420. Open requests · " +
        open.map((row) => shortRef(row.request_id)).join(", "),
    );
    return;
  }
  const c = named ?? open[0];
  if (named) text = text.slice(5).trim();
  if (!c) {
    // Not about a request: maybe a stock list typed without /stock.
    const p = await previewText(sql, orgId, text);
    if (!("ok" in p) && p.rows.some((r) => r.partGuess?.canonicalPartId)) {
      await sendPreview(chatId, p);
      return;
    }
    await sendText(
      chatId,
      "No open request for you right now. I'll message you when a buyer needs a part.",
    );
    return;
  }
  await recordReply(sql, c.request_id, orgId, text, now);
}

async function stockMessage(
  sql: Sql,
  chatId: string,
  orgId: string,
  m: NonNullable<TgUpdate["message"]>,
  text: string,
) {
  let p: IngestPreview | IngestError;
  if (m.photo?.length) {
    await sendText(chatId, "Reading your register…");
    p = await previewRegister(sql, orgId, `tg://file/${m.photo.at(-1)!.file_id}`);
  } else if (m.document) {
    if ((m.document.file_size ?? 0) > 10 * 1024 * 1024) {
      await sendText(chatId, "That file is too big (10 MB max).");
      return;
    }
    const file = await downloadFile(m.document.file_id);
    p = file
      ? await previewSpreadsheet(sql, orgId, {
          bytes: file.bytes,
          name: m.document.file_name ?? "stock.csv",
        })
      : { ok: false, code: "upstream_timeout", message: "Couldn't download that file" };
  } else if (m.voice || m.audio) {
    const said = await transcriber().transcribe(`tg://file/${(m.voice ?? m.audio)!.file_id}`);
    p = said
      ? await previewText(sql, orgId, said, { voice: true })
      : {
          ok: false,
          code: "upstream_timeout",
          message: "Couldn't hear that voice note; please type the list",
        };
  } else {
    const list = text.replace(/^\/?stock\b[:\s]*/i, "");
    if (!list) {
      await sendText(
        chatId,
        'Send your items after /stock, e.g. "/stock 6205 ZZ 12, A38 belt 4, 35x52x7 seal 10".',
      );
      return;
    }
    p = await previewText(sql, orgId, list);
  }
  if ("ok" in p) {
    await sendText(chatId, p.message);
    return;
  }
  await sendPreview(chatId, p);
}

async function sendPreview(chatId: string, p: IngestPreview) {
  const { text, sure, usable } = previewSummary(p);
  const buttons: Buttons = [];
  if (sure) buttons.push([{ label: `✅ Publish ${sure} sure`, data: `stk:${p.ingestId}:sure` }]);
  if (usable > sure)
    buttons.push([
      { label: `☑️ Publish all ${usable} (I checked)`, data: `stk:${p.ingestId}:all` },
    ]);
  buttons.push([{ label: "✖ Cancel", data: `stk:${p.ingestId}:no` }]);
  await sendText(chatId, text, buttons);
}

async function onButton(sql: Sql, q: NonNullable<TgUpdate["callback_query"]>, now: Date) {
  await tg("answerCallbackQuery", { callback_query_id: q.id }).catch(() => {});
  const chatId = String(q.message?.chat.id ?? q.from.id);
  const link = await linkOf(sql, chatId);
  if (!link || !q.data) return;
  const [kind, a, b] = q.data.split(":");

  if (kind === "stk" && a && b && link.role === "supplier") {
    const [own] = await sql`select 1 from ingests where id = ${a} and org_id = ${link.orgId}`;
    if (!own) return;
    if (b === "no") {
      await sql`update ingests set committed_at = ${now}, rows = '[]'::jsonb where id = ${a} and committed_at is null`;
      await sendText(chatId, "Cancelled. Nothing was published.");
      return;
    }
    const res = await commitChoice(sql, a, b === "all" ? "all" : "sure", now);
    await sendText(
      chatId,
      "ok" in res
        ? res.message
        : `Published ${res.committed} item${res.committed === 1 ? "" : "s"}. Buyers nearby will find you first for these parts.`,
    );
    return;
  }
  if (kind === "rep" && a && b && link.role === "supplier") {
    await recordReply(sql, a, link.orgId, b, now);
    return;
  }
  if (kind === "ask" && a && link.role === "buyer") {
    const result = await requestPrice(sql, a, chatId, now);
    await sendText(
      chatId,
      result.ok ? "Price requested. The revised offer will appear here." : result.message,
    );
    return;
  }
  if (kind === "rev" && a && link.role === "buyer") {
    const [offer] =
      await sql`select f.part_label,f.condition,f.price_paise from offers f join requests r on r.id=f.request_id where f.id=${a} and f.status='open' and r.buyer_chat_id=${chatId}`;
    if (!offer || Number(offer.price_paise) !== Number(b)) {
      await sendText(chatId, "That offer has changed. Check the latest quote.");
      return;
    }
    await sendText(
      chatId,
      `Alternative brand · ${offer.part_label} · ${offer.condition}. Confirm that it suits your machine.`,
      [[{ label: "Accept this alternative", data: `alt:${a}:${b}` }]],
    );
    return;
  }
  if ((kind === "acc" || kind === "alt") && a && link.role === "buyer") {
    const [own] = await sql`
      select 1 from offers f join requests r on r.id = f.request_id
      where f.id = ${a} and r.buyer_org_id = ${link.orgId} and r.buyer_chat_id=${chatId}`;
    if (!own) return;
    const res = await acceptOffer(sql, a, "pickup", now, {
      expectedPricePaise: Number(b),
      reviewed: kind === "alt",
    });
    if (!res.ok) await sendText(chatId, "That offer is no longer available.");
    return;
  }
  if (kind === "ans" && a && link.role === "buyer") {
    const [open] = await sql`
      select id, missing_questions from requests
      where buyer_org_id = ${link.orgId} and buyer_chat_id=${chatId} and status = 'needs_info' order by created_at desc limit 1`;
    const question = open?.missing_questions?.[0];
    if (!open || !question) return;
    await answerQuestion(sql, open.id, question.id, a, intakeDeps(sql), now);
  }
}
