/** Dates, distances and times, the way runners read and type them. */

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const pad = (n: number) => String(n).padStart(2, '0');

/** 25:30, or 1:10:00 from an hour on. */
export function clock(seconds: number) {
  const [h, m, s] = [Math.floor(seconds / 3600), Math.floor((seconds % 3600) / 60), seconds % 60];
  return h ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
}

/** The seconds in 25:30 or 1:10:00, or null when it is neither. */
export function readClock(text: string) {
  const found = /^(?:(\d{1,3}):([0-5]?\d)|(\d{1,3})):([0-5]\d)$/.exec(text.trim());
  if (!found) return null;
  const [, h = 0, m, only, s] = found;
  return (Number(h) * 3600 + Number(m ?? only) * 60 + Number(s)) || null;
}

/** Every metre, without zeros at the end: 5, 7.5, 21.097. */
export const km = (metres: number) => String(metres / 1000);

/** The metres in 5, 7.5 or 7,5, or null. */
export function readKm(text: string) {
  if (!/^\d{1,4}([.,]\d{1,3})?$/.test(text.trim())) return null;
  return Math.round(Number(text.trim().replace(',', '.')) * 1000) || null;
}

/** The time for one kilometre. */
export const pace = (metres: number, seconds: number) => clock(Math.round((seconds * 1000) / metres));

export const runs = (count: number) => `${count} ${count === 1 ? 'run' : 'runs'}`;

const parts = (day: string) => day.split('-').map(Number) as [number, number, number];

/** Today where the runner is, which is not always the day it is in UTC. */
export const today = (now = new Date()) => `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;

/** Wed 23 Dec */
export function shortDay(day: string) {
  const [y, m, d] = parts(day);
  return `${weekday(y, m, d).slice(0, 3)} ${dayAndMonth(day)}`;
}

/** 23 Dec */
export function dayAndMonth(day: string) {
  const [, m, d] = parts(day);
  return `${d} ${MONTHS[m - 1]!.slice(0, 3)}`;
}

/** Friday 25 December */
export function longDay(day: string) {
  const [y, m, d] = parts(day);
  return `${weekday(y, m, d)} ${d} ${MONTHS[m - 1]}`;
}

const weekday = (y: number, m: number, d: number) => DAYS[new Date(y, m - 1, d).getDay()]!;

export const monthName = (month: string) => MONTHS[Number(month.slice(5, 7)) - 1]!;

/** The month `by` months from 2026-12. */
export function monthFrom(month: string, by: number) {
  const [y, m] = month.split('-').map(Number) as [number, number];
  const to = new Date(y, m - 1 + by, 1);
  return `${to.getFullYear()}-${pad(to.getMonth() + 1)}`;
}

/** The days of a month in weeks from Monday, with null before the first and after the last. */
export function calendar(month: string): (string | null)[] {
  const [y, m] = month.split('-').map(Number) as [number, number];
  const before = (new Date(y, m - 1, 1).getDay() + 6) % 7;
  const count = new Date(y, m, 0).getDate();
  return Array.from({ length: Math.ceil((before + count) / 7) * 7 }, (_, i) => {
    const day = i - before + 1;
    return day < 1 || day > count ? null : `${month}-${pad(day)}`;
  });
}
