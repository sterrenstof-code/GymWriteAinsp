/** Local calendar days as YYYY-MM-DD, the only date format in the database. */
export type Day = string;

const pad = (n: number) => String(n).padStart(2, "0");

export const toDay = (d: Date): Day => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export function fromDay(day: Day): Date {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(day: Day, n: number): Day {
  const d = fromDay(day);
  d.setDate(d.getDate() + n);
  return toDay(d);
}

/** 1 = Monday ... 7 = Sunday. */
export const weekdayNumber = (day: Day) => fromDay(day).getDay() || 7;
