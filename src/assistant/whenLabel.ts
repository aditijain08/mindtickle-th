const time = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit" });
const day = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" });
const dayAndYear = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" });

/** "2:14 PM" today, "Yesterday", "Dec 6" this year, "Dec 20, 2025" before that. */
export function whenLabel(timestamp: number, now = Date.now()): string {
  const date = new Date(timestamp);
  const today = new Date(now);
  const startOfToday = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();
  // Built from calendar fields, not "minus 24 hours", so daylight-saving days are right.
  const startOfYesterday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1).getTime();
  if (timestamp >= startOfToday) return time.format(date);
  if (timestamp >= startOfYesterday) return "Yesterday";
  return date.getFullYear() === today.getFullYear() ? day.format(date) : dayAndYear.format(date);
}
