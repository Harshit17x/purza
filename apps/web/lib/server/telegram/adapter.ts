import type { ChannelAdapter } from "../channels";
import { sendText } from "./api";
import { chatsOf } from "./links";

/** Outbound Telegram: the buyer's chats for org-less messages, the supplier's chats otherwise. */
export const telegramAdapter: ChannelAdapter = {
  name: "telegram",
  async deliver(db, msg) {
    const orgId = msg.orgId;
    if (!orgId) {
      const [r] =
        await db`select buyer_org_id,buyer_chat_id from requests where id = ${msg.requestId}`;
      if (r?.buyer_chat_id) {
        if ((await chatsOf(db, r.buyer_org_id, "buyer")).includes(r.buyer_chat_id))
          await sendText(r.buyer_chat_id, msg.text, msg.buttons);
        return;
      }
      // Web-started requests have no originating chat.
      return;
    }
    for (const chat of await chatsOf(db, orgId, "supplier"))
      await sendText(chat, msg.text, msg.buttons);
  },
};
