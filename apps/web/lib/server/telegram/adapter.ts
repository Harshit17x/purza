import type { ChannelAdapter } from "../channels";
import { sendText } from "./api";
import { chatsOf } from "./links";

/** Outbound Telegram: the buyer's chats for org-less messages, the supplier's chats otherwise. */
export const telegramAdapter: ChannelAdapter = {
  name: "telegram",
  async deliver(db, msg) {
    let orgId = msg.orgId;
    const role = orgId ? "supplier" : "buyer";
    if (!orgId) {
      const [r] = await db`select buyer_org_id from requests where id = ${msg.requestId}`;
      orgId = (r?.buyer_org_id as string | undefined) ?? null;
    }
    if (!orgId) return;
    for (const chat of await chatsOf(db, orgId, role)) await sendText(chat, msg.text, msg.buttons);
  },
};
