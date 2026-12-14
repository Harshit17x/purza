import { getSql } from "@/lib/db/client";
import { apiError, handle, json, readJson } from "@/lib/server/http";
import { handleUpdate, type TgUpdate } from "@/lib/server/telegram/inbound";

/**
 * POST /api/telegram/webhook — Telegram calls this for every message and button tap. Telegram
 * sends back the secret we gave setWebhook in X-Telegram-Bot-Api-Secret-Token. Always answers 200
 * once authenticated, so Telegram doesn't retry a message we already handled or can't handle.
 */
export const POST = handle(async (request: Request) => {
  const secret = process.env.TELEGRAM_WEBHOOK_SECRET;
  if (!secret || request.headers.get("x-telegram-bot-api-secret-token") !== secret) {
    return apiError(401 as never, "validation", "Bad webhook secret");
  }
  const update = (await readJson(request)) as TgUpdate | undefined;
  if (!update || typeof update.update_id !== "number") return json({ ok: true });
  try {
    await handleUpdate(getSql(), update);
  } catch (err) {
    console.error("telegram update failed", err);
  }
  return json({ ok: true });
});
