/**
 * Formatting utilities aligned with docs/CONTRACT.md:
 * money = integer paise, distance = metres, time = ISO-8601 UTC displayed in IST.
 */

const INR_FORMATTER = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

const INR_DECIMAL_FORMATTER = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const IST_TIME_FORMATTER = new Intl.DateTimeFormat("en-IN", {
  timeZone: "Asia/Kolkata",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

export function formatPaise(paise: number): string {
  const rupees = paise / 100;
  return paise % 100 === 0 ? INR_FORMATTER.format(rupees) : INR_DECIMAL_FORMATTER.format(rupees);
}

export function formatDistance(metres: number): string {
  // Rounding decides the unit, so 999.6 m reads "1.0 km", never "1000 m".
  if (Math.round(metres) < 1000) return `${Math.round(metres)} m`;
  const km = metres / 1000;
  return `${km >= 9.95 ? Math.round(km) : km.toFixed(1)} km`;
}

export function formatElapsedMs(ms: number): string {
  const clamped = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(clamped / 3600);
  const mins = Math.floor((clamped % 3600) / 60);
  const secs = clamped % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return hours > 0 ? `${hours}:${pad(mins)}:${pad(secs)}` : `${pad(mins)}:${pad(secs)}`;
}

export function formatIstTime(isoUtc: string): string {
  const date = new Date(isoUtc);
  if (Number.isNaN(date.getTime())) return "—";
  return `${IST_TIME_FORMATTER.format(date)} IST`;
}
