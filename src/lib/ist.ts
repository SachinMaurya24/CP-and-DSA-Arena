// Shared IST (Asia/Kolkata, UTC+05:30) date/time utilities.
// IST does not observe Daylight Saving Time, so the offset is always +05:30.

export const IST_TIMEZONE = "Asia/Kolkata";
export const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000; // +05:30 in ms
export const MS_PER_DAY = 24 * 60 * 60 * 1000;

/**
 * Returns the YYYY-MM-DD calendar date in IST for a given epoch ms or Date.
 */
export function toIstDateString(input: number | Date): string {
  const ms = typeof input === "number" ? input : input.getTime();
  const istShifted = new Date(ms + IST_OFFSET_MS);
  const year = istShifted.getUTCFullYear();
  const month = String(istShifted.getUTCMonth() + 1).padStart(2, "0");
  const day = String(istShifted.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/**
 * Returns UTC epoch ms for 00:00:00.000 IST on the given YYYY-MM-DD date.
 */
export function getIstStartOfDayMs(dateStr: string): number {
  const [y, m, d] = dateStr.split("-").map(Number);
  return Date.UTC(y, m - 1, d, 0, 0, 0, 0) - IST_OFFSET_MS;
}

/**
 * Returns the day of week in IST (0 = Sunday, 1 = Monday, ..., 6 = Saturday).
 */
export function getIstWeekday(dateStr: string): number {
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

/**
 * Shifts an IST YYYY-MM-DD date string by delta days.
 */
export function addIstDays(dateStr: string, delta: number): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const shifted = new Date(Date.UTC(y, m - 1, d + delta));
  const year = shifted.getUTCFullYear();
  const month = String(shifted.getUTCMonth() + 1).padStart(2, "0");
  const day = String(shifted.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/**
 * Returns the Monday YYYY-MM-DD date string of the IST ISO week containing dateStr.
 * Monday–Sunday ensures the Sunday Weekly Recap aligns cleanly with the week end.
 */
export function getIstWeekStart(dateStr: string): string {
  const weekday = getIstWeekday(dateStr); // 0=Sun..6=Sat
  const offsetFromMonday = weekday === 0 ? -6 : 1 - weekday;
  return addIstDays(dateStr, offsetFromMonday);
}

/**
 * Returns the YYYY-MM month prefix for an IST date string.
 */
export function getIstMonthPrefix(dateStr: string): string {
  return dateStr.slice(0, 7);
}

/**
 * Returns chronological array of `count` IST YYYY-MM-DD strings ending on `endDateStr`.
 */
export function getLastNDaysIst(endDateStr: string, count: number): string[] {
  const days: string[] = [];
  for (let i = count - 1; i >= 0; i--) {
    days.push(addIstDays(endDateStr, -i));
  }
  return days;
}

const SHORT_MONTHS = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

/**
 * Formats an ISO timestamp string in deterministic human-readable IST format
 * (avoids Node vs browser Intl ICU casing differences during SSR hydration).
 */
export function formatIstDateTime(isoString: string): string {
  const ms = Date.parse(isoString);
  if (Number.isNaN(ms)) return "Invalid date";
  const ist = new Date(ms + IST_OFFSET_MS);
  const day = String(ist.getUTCDate()).padStart(2, "0");
  const month = SHORT_MONTHS[ist.getUTCMonth()];
  const year = ist.getUTCFullYear();
  const rawHour = ist.getUTCHours();
  const period = rawHour >= 12 ? "PM" : "AM";
  const hour12 = rawHour % 12 === 0 ? 12 : rawHour % 12;
  const minute = String(ist.getUTCMinutes()).padStart(2, "0");
  return `${day} ${month} ${year}, ${hour12}:${minute} ${period} IST`;
}

/**
 * Formats a YYYY-MM-DD IST date string deterministically as e.g. "28 Dec 2026".
 */
export function formatIstDisplayDate(dateStr: string): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  if (!y || !m || !d) return dateStr;
  return `${String(d).padStart(2, "0")} ${SHORT_MONTHS[m - 1]} ${y}`;
}

/**
 * Formats a short relative time label like "Just now", "5m ago", "2h ago".
 */
export function formatRelativeTime(isoString: string, nowMs: number = Date.now()): string {
  const thenMs = new Date(isoString).getTime();
  if (Number.isNaN(thenMs)) return "Unknown";
  const diffSec = Math.max(0, Math.floor((nowMs - thenMs) / 1000));
  if (diffSec < 60) return "Just now";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  return `${diffDays}d ago`;
}

/**
 * Difference in whole calendar days (dateB - dateA) between two YYYY-MM-DD strings.
 */
export function diffIstDays(dateA: string, dateB: string): number {
  const [y1, m1, d1] = dateA.split("-").map(Number);
  const [y2, m2, d2] = dateB.split("-").map(Number);
  const msA = Date.UTC(y1, m1 - 1, d1);
  const msB = Date.UTC(y2, m2 - 1, d2);
  return Math.round((msB - msA) / MS_PER_DAY);
}
