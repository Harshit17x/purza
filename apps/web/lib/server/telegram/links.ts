import type { Db } from "@/lib/db/client";
import type { Role } from "./invite";

export { inviteCode, readInvite, type Role } from "./invite";

export async function linkChat(db: Db, chatId: string, orgId: string, role: Role) {
  await db`
    insert into channel_links (channel, chat_id, org_id, role) values ('telegram', ${chatId}, ${orgId}, ${role})
    on conflict (channel, chat_id) do update set org_id = excluded.org_id, role = excluded.role`;
  // Messages to this org now go to Telegram instead of the simulator.
  await db`update orgs set contact_via = 'telegram', updated_at = now() where id = ${orgId}`;
}

export async function linkOf(db: Db, chatId: string) {
  const [row] = await db`
    select l.org_id, l.role, o.name from channel_links l join orgs o on o.id = l.org_id
    where l.channel = 'telegram' and l.chat_id = ${chatId}`;
  return row
    ? { orgId: row.org_id as string, role: row.role as Role, name: row.name as string }
    : null;
}

export async function chatsOf(db: Db, orgId: string, role: Role): Promise<string[]> {
  const rows = await db`
    select chat_id from channel_links where channel = 'telegram' and org_id = ${orgId} and role = ${role}`;
  return rows.map((r) => r.chat_id as string);
}
