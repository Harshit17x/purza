import type { Rng } from "../runtime";

/** 6-digit handover code. The buyer gets it; the supplier types it at the gate. Stored only hashed. */
export function generateOtp(rng: Rng): string {
  return String(Math.floor(rng() * 1_000_000)).padStart(6, "0");
}

export const isOtpShape = (s: string) => /^\d{6}$/.test(s.trim());
