import { getSql, resetSql } from "@/lib/db/client";
import { apiError, handle, json, readJson } from "@/lib/server/http";
import { handleUpdate, type TgUpdate } from "@/lib/server/telegram/inbound";

/**
 * POST /api/telegram/webhook — Telegram calls this for every message and button tap. Telegram
 * sends back the secret we gave setWebhook in X-Telegram-Bot-Api-Secret-Token. Always answers 200
 * once authenticated, so Telegram doesn't retry a message we already handled or can't handle.
 */
const UPDATE_TIMEOUT_MS = 20_000;

export const POST = handle(async (request: Request) => {
  const secret = process.env.TELEGRAM_WEBHOOK_SECRET;
  if (!secret || request.headers.get("x-telegram-bot-api-secret-token") !== secret) {
    return apiError(401 as never, "validation", "Bad webhook secret");
  }
  const update = (await readJson(request)) as TgUpdate | undefined;
  if (!update || typeof update.update_id !== "number") return json({ ok: true });
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    await Promise.race([
      handleUpdate(getSql(), update),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error("update stalled")), UPDATE_TIMEOUT_MS);
      }),
    ]);
  } catch (err) {
    console.error("telegram update failed", err);
    if (err instanceof Error && err.message === "update stalled") {
      // Forget the update and let Telegram send it again on a fresh connection, instead of
      // dropping the user's message.
      await resetSql();
      await getSql()`delete from telegram_updates where update_id = ${update.update_id}`.catch(
        () => {},
      );
      return apiError(503 as never, "upstream_timeout", "Try again");
    }
  } finally {
    clearTimeout(timer);
  }
  return json({ ok: true });
});
