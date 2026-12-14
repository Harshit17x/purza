import type { Db } from "@/lib/db/client";
import { telegramEnabled } from "./telegram/api";
import { telegramAdapter } from "./telegram/adapter";

/**
 * ChannelAdapter: how Purza talks to buyers and suppliers. The loop never knows which channel an org
 * uses; it calls send() and every message is logged in `messages`. "sim" delivers nothing outside
 * the database (the sim inbox answers instead). Telegram plugs in here behind the same interface.
 */

export type ChannelName = "sim" | "telegram" | "whatsapp";

export interface OutMessage {
  requestId: string;
  /** null = the buyer of the request. */
  orgId: string | null;
  text: string;
  /** Optional reply buttons, rows of { label, data }. Channels without buttons show the text only. */
  buttons?: { label: string; data: string }[][] | undefined;
}

export interface ChannelAdapter {
  readonly name: ChannelName;
  deliver(db: Db, msg: OutMessage): Promise<void>;
}

const sim: ChannelAdapter = { name: "sim", async deliver() {} };
const adapters = new Map<ChannelName, ChannelAdapter>([["sim", sim]]);
adapters.set("telegram", telegramAdapter);

export function registerChannel(a: ChannelAdapter) {
  adapters.set(a.name, a);
}

/** Channel of an org (or of the request's buyer). Unknown or unregistered channels fall back to sim. */
async function channelFor(db: Db, msg: OutMessage): Promise<ChannelName> {
  const [row] = msg.orgId
    ? await db`select contact_via::text as ch from orgs where id = ${msg.orgId}`
    : await db`select o.contact_via::text as ch from requests r join orgs o on o.id = r.buyer_org_id
               where r.id = ${msg.requestId}`;
  const ch = (row?.ch ?? "sim") as ChannelName;
  if (ch === "telegram" && !telegramEnabled()) return "sim";
  return adapters.has(ch) ? ch : "sim";
}

export async function send(db: Db, msg: OutMessage, now = new Date()) {
  const ch = await channelFor(db, msg);
  await db`
    insert into messages (request_id, org_id, direction, channel, body, created_at)
    values (${msg.requestId}, ${msg.orgId}, 'out', ${ch}, ${msg.text}, ${now})`;
  try {
    await adapters.get(ch)!.deliver(db, msg);
  } catch (err) {
    // A failed delivery never breaks the loop; the message stays logged and escalation moves on.
    console.error(`channel ${ch} failed`, err);
  }
}

export async function logInbound(
  db: Db,
  requestId: string,
  orgId: string | null,
  text: string,
  now = new Date(),
) {
  const ch = orgId
    ? ((await db`select contact_via::text as ch from orgs where id = ${orgId}`)[0]?.ch ?? "sim")
    : "sim";
  await db`
    insert into messages (request_id, org_id, direction, channel, body, created_at)
    values (${requestId}, ${orgId}, 'in', ${ch}, ${text}, ${now})`;
}
