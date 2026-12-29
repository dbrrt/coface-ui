/** Calendar dates as "YYYY-MM-DD", without a time zone. They sort and compare as text. */
export type IsoDate = string;

const toDate = (date: IsoDate) => new Date(`${date}T00:00:00Z`);
const toIso = (date: Date): IsoDate => date.toISOString().slice(0, 10);

export function addDays(date: IsoDate, days: number): IsoDate {
  const next = toDate(date);
  next.setUTCDate(next.getUTCDate() + days);
  return toIso(next);
}

/** Keeps the day of the month, or uses the last one: 31 January plus a month is 28 or 29 February. */
export function addMonths(date: IsoDate, months: number): IsoDate {
  const next = toDate(date);
  const day = next.getUTCDate();
  next.setUTCDate(1);
  next.setUTCMonth(next.getUTCMonth() + months);
  const last = new Date(Date.UTC(next.getUTCFullYear(), next.getUTCMonth() + 1, 0)).getUTCDate();
  next.setUTCDate(Math.min(day, last));
  return toIso(next);
}

/** The weeks that show a month, including the days around it. */
export function monthWeeks(date: IsoDate, weekStartsOn = 1): IsoDate[][] {
  const first = `${date.slice(0, 7)}-01`;
  let day = addDays(first, -((toDate(first).getUTCDay() - weekStartsOn + 7) % 7));
  const weeks: IsoDate[][] = [];
  do {
    weeks.push(Array.from({ length: 7 }, (_, index) => addDays(day, index)));
    day = addDays(day, 7);
  } while (day.slice(0, 7) === date.slice(0, 7));
  return weeks;
}

export function formatDate(date: IsoDate, options: Intl.DateTimeFormatOptions = { day: "numeric", month: "short", year: "numeric" }): string {
  return toDate(date).toLocaleDateString(undefined, { ...options, timeZone: "UTC" });
}

/** Today where the user is. */
export function today(): IsoDate {
  const now = new Date();
  return toIso(new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())));
}
