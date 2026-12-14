import { inviteCode, type Role } from "../apps/web/lib/server/telegram/invite";
import { connect } from "./seed/db";

/**
 * Telegram bot setup (free). Reads apps/web/.env.local.
 *   pnpm telegram invites            invite links for every org (buyer + supplier)
 *   pnpm telegram webhook <url>      production: point Telegram at https://<site>/api/telegram/webhook
 *   pnpm telegram poll [appUrl]      local demo, no public URL: pulls updates and forwards them to the
 *                                    local app (default http://localhost:3100), and ticks the clock
 */

const token = process.env.TELEGRAM_BOT_TOKEN;
const secret = process.env.TELEGRAM_WEBHOOK_SECRET;
if (!token || !secret) {
  console.error("Set TELEGRAM_BOT_TOKEN and TELEGRAM_WEBHOOK_SECRET in apps/web/.env.local");
  process.exit(1);
}

async function tg<T>(method: string, body: Record<string, unknown> = {}): Promise<T> {
  const res = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  const out = (await res.json()) as { ok: boolean; result: T; description?: string };
  if (!out.ok) throw new Error(`${method}: ${out.description}`);
  return out.result;
}

const [cmd, arg] = process.argv.slice(2);

if (cmd === "invites") {
  const me = await tg<{ username: string }>("getMe");
  const sql = connect();
  const orgs = await sql`select id, name, type::text as type from orgs order by id`;
  await sql.end();
  const link = (id: string, role: Role) =>
    `https://t.me/${me.username}?start=${inviteCode(id, role)}`;
  for (const o of orgs) {
    console.log(`${o.id}  ${o.name} (${o.type})`);
    console.log(`  supplier: ${link(o.id, "supplier")}`);
    if (o.type === "factory") console.log(`  buyer:    ${link(o.id, "buyer")}`);
  }
} else if (cmd === "webhook") {
  if (!arg?.startsWith("https://")) throw new Error("Usage: pnpm telegram webhook https://<site>");
  const url = `${arg.replace(/\/$/, "")}/api/telegram/webhook`;
  await tg("setWebhook", {
    url,
    secret_token: secret,
    allowed_updates: ["message", "callback_query"],
  });
  console.log(`Webhook set: ${url}`);
} else if (cmd === "poll") {
  const app = (arg ?? "http://localhost:3100").replace(/\/$/, "");
  await tg("deleteWebhook");
  const me = await tg<{ username: string }>("getMe");
  console.log(`Polling @${me.username} → ${app}. Ctrl+C to stop.`);
  let offset = 0;
  let lastTick = 0;
  for (;;) {
    try {
      const updates = await tg<{ update_id: number }[]>("getUpdates", {
        offset,
        timeout: 20,
        allowed_updates: ["message", "callback_query"],
      });
      for (const u of updates) {
        offset = u.update_id + 1;
        const res = await fetch(`${app}/api/telegram/webhook`, {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "x-telegram-bot-api-secret-token": secret,
          },
          body: JSON.stringify(u),
        });
        if (!res.ok) console.error(`update ${u.update_id}: ${res.status}`);
      }
      if (Date.now() - lastTick > 15_000) {
        lastTick = Date.now();
        await fetch(`${app}/api/cron/tick`).catch(() => {});
      }
    } catch (err) {
      console.error(String(err));
      await new Promise((r) => setTimeout(r, 3000));
    }
  }
} else {
  console.log("Usage: pnpm telegram invites | webhook <https://site> | poll [appUrl]");
}
