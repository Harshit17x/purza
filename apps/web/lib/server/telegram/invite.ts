import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Invite links: https://t.me/<bot>?start=<code>. The code names the org and role and is signed, so
 * nobody can join as another shop by guessing an id. Telegram allows [A-Za-z0-9_-], ≤ 64 chars.
 */

export type Role = "buyer" | "supplier";
const secret = () =>
  process.env.TELEGRAM_WEBHOOK_SECRET || process.env.PHONE_HASH_SALT || "purza-local-salt";
const sign = (payload: string) =>
  createHmac("sha256", secret()).update(payload).digest("base64url").slice(0, 10);

export function inviteCode(orgId: string, role: Role): string {
  const payload = `${role === "buyer" ? "b" : "s"}-${orgId}`;
  return `${payload}-${sign(payload)}`;
}

export function readInvite(code: string): { orgId: string; role: Role } | null {
  const m = /^([bs])-([A-Za-z0-9_]+)-([A-Za-z0-9_-]{10})$/.exec(code.trim());
  if (!m) return null;
  const want = Buffer.from(sign(`${m[1]}-${m[2]}`));
  const got = Buffer.from(m[3]!);
  if (want.length !== got.length || !timingSafeEqual(want, got)) return null;
  return { orgId: m[2]!, role: m[1] === "b" ? "buyer" : "supplier" };
}
