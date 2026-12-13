import { tokens, type LightOfDay } from "../tokens/tokens";

const WEEKDAYS = ["Zo", "Ma", "Di", "Wo", "Do", "Vr", "Za"];
const WEEKDAYS_LONG = ["Zondag", "Maandag", "Dinsdag", "Woensdag", "Donderdag", "Vrijdag", "Zaterdag"];
const MONTHS = ["jan", "feb", "mrt", "apr", "mei", "jun", "jul", "aug", "sep", "okt", "nov", "dec"];
const pad = (n: number) => String(n).padStart(2, "0");

export const weekday = (d: Date) => WEEKDAYS[d.getDay()];
export const weekdayLong = (d: Date) => WEEKDAYS_LONG[d.getDay()];
export const dayMonth = (d: Date) => `${d.getDate()} ${MONTHS[d.getMonth()]}`;
export const dayMonthYear = (d: Date) => `${dayMonth(d)} ${d.getFullYear()}`;
export const clock = (d: Date) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
export const number = (n: number) => n.toLocaleString("nl-NL");
export const duration = (s: number) => `${Math.floor(s / 60)}:${pad(Math.floor(s % 60))}`;

export const hoursOf = (d: Date) => d.getHours() + d.getMinutes() / 60;
export function hoursLabel(hours: number) {
  const minutes = Math.round(hours * 60);
  return `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`;
}

export function isoWeek(d: Date) {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  t.setUTCDate(t.getUTCDate() + 4 - (t.getUTCDay() || 7));
  return Math.ceil(((t.getTime() - Date.UTC(t.getUTCFullYear(), 0, 1)) / 86_400_000 + 1) / 7);
}

/** Looks the hour up in the ranges from tokens.json ("22-05" wraps past midnight). */
export function lightOfDay(hours: number): LightOfDay {
  for (const [name, { hours: range }] of Object.entries(tokens.lightOfDay)) {
    const [from, to] = range.split("-").map(Number);
    if (from < to ? hours >= from && hours < to : hours >= from || hours < to) return name as LightOfDay;
  }
  return "nacht";
}

/** Shown wherever a document has no title yet. */
export const UNTITLED = "Naamloos";

export const countWords = (text: string) => (text.trim() ? text.trim().split(/\s+/).length : 0);

/** Length of the correctly typed start of a copywork passage. */
export function matchLength(source: string, typed: string) {
  let i = 0;
  while (i < source.length && i < typed.length && source[i] === typed[i]) i++;
  return i;
}
