const dateFormat = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });

/** "2026-08-06" becomes "Aug 6, 2026". Date-only ISO strings are read as UTC so the day never shifts. */
export const formatDate = (iso: string) => dateFormat.format(new Date(`${iso}T00:00:00Z`));

export const formatDuration = (minutes: number) => `${minutes} min`;

export const initials = (name: string) =>
  name
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

const shortDateFormat = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" });

/** "2026-08-06" becomes "Aug 6". Same UTC reading as formatDate. */
export const formatShortDate = (iso: string) => shortDateFormat.format(new Date(`${iso}T00:00:00Z`));
