/**
 * Minimal Telegram Bot API client (free, no SDK). The transport is swappable so tests can record
 * calls instead of hitting Telegram.
 */

export type TgTransport = (method: string, body: Record<string, unknown>) => Promise<unknown>;

const token = () => process.env.TELEGRAM_BOT_TOKEN?.trim() || undefined;
export const telegramEnabled = () => !!token();

const httpTransport: TgTransport = async (method, body) => {
  const t = token();
  if (!t) throw new Error("TELEGRAM_BOT_TOKEN is not set");
  const res = await fetch(`https://api.telegram.org/bot${t}/${method}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(10_000),
  });
  const out = (await res.json()) as { ok: boolean; result?: unknown; description?: string };
  if (!out.ok) throw new Error(`telegram ${method}: ${out.description ?? res.status}`);
  return out.result;
};

let transport: TgTransport = httpTransport;

/** Tests only. */
export function setTelegramTransport(t: TgTransport | null) {
  transport = t ?? httpTransport;
}

export const tg = <T = unknown>(method: string, body: Record<string, unknown>) =>
  transport(method, body) as Promise<T>;

export type Buttons = { label: string; data: string }[][];

export function sendText(chatId: string, text: string, buttons?: Buttons) {
  return tg("sendMessage", {
    chat_id: chatId,
    text,
    ...(buttons?.length
      ? {
          reply_markup: {
            inline_keyboard: buttons.map((row) =>
              row.map((b) => ({ text: b.label.slice(0, 60), callback_data: b.data })),
            ),
          },
        }
      : {}),
  });
}

/** Downloads a file the user sent. The URL contains the bot token, so it never leaves the server. */
export async function downloadFile(
  fileId: string,
): Promise<{ bytes: Buffer; mime: string } | null> {
  const t = token();
  if (!t) return null;
  const file = await tg<{ file_path?: string }>("getFile", { file_id: fileId });
  if (!file.file_path) return null;
  const res = await fetch(`https://api.telegram.org/file/bot${t}/${file.file_path}`, {
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) return null;
  const ext = file.file_path.split(".").pop()?.toLowerCase();
  const mime =
    ext === "jpg" || ext === "jpeg"
      ? "image/jpeg"
      : ext === "png"
        ? "image/png"
        : ext === "oga" || ext === "ogg"
          ? "audio/ogg"
          : (res.headers.get("content-type") ?? "application/octet-stream");
  return { bytes: Buffer.from(await res.arrayBuffer()), mime };
}
