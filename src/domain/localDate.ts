/**
 * Calendar dates and wall-clock times without time zone arithmetic.
 *
 * Day math is done on `YYYY-MM-DD` strings through UTC, so a day is always one
 * day long, whatever DST or time zone the device is in. Conversion to a real
 * instant (`Date`) happens only at the edges, in the device's current zone.
 */
import type { LocalDate, LocalTime, Weekday } from '@/types/care';

const pad = (value: number) => String(value).padStart(2, '0');

export function toLocalDate(date: Date): LocalDate {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function toLocalTime(date: Date): LocalTime {
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** Minutes east of UTC for this instant in the device's zone. */
export function utcOffsetMinutes(date: Date): number {
  const offset = -date.getTimezoneOffset();
  return offset === 0 ? 0 : offset;
}

export function isLocalDate(value: unknown): value is LocalDate {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number) as [number, number, number];
  const utc = new Date(Date.UTC(y, m - 1, d));
  return utc.getUTCFullYear() === y && utc.getUTCMonth() === m - 1 && utc.getUTCDate() === d;
}

export function isLocalTime(value: unknown): value is LocalTime {
  return typeof value === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}

function toUtcDays(date: LocalDate): number {
  const [y, m, d] = date.split('-').map(Number) as [number, number, number];
  return Date.UTC(y, m - 1, d) / 86_400_000;
}

function fromUtcDays(days: number): LocalDate {
  const utc = new Date(days * 86_400_000);
  return `${utc.getUTCFullYear()}-${pad(utc.getUTCMonth() + 1)}-${pad(utc.getUTCDate())}`;
}

export function addDays(date: LocalDate, days: number): LocalDate {
  return fromUtcDays(toUtcDays(date) + days);
}

/** Whole days from `from` to `to` (negative if `to` is earlier). */
export function daysBetween(from: LocalDate, to: LocalDate): number {
  return toUtcDays(to) - toUtcDays(from);
}

/** 1 = Monday … 7 = Sunday. */
export function weekdayOf(date: LocalDate): Weekday {
  const day = new Date(toUtcDays(date) * 86_400_000).getUTCDay();
  return (day === 0 ? 7 : day) as Weekday;
}

/** Inclusive list of dates. */
export function dateRange(from: LocalDate, to: LocalDate): LocalDate[] {
  const count = daysBetween(from, to);
  return count < 0 ? [] : Array.from({ length: count + 1 }, (_, i) => addDays(from, i));
}

export function startOfWeek(date: LocalDate): LocalDate {
  return addDays(date, 1 - weekdayOf(date));
}

export function startOfMonth(date: LocalDate): LocalDate {
  return `${date.slice(0, 8)}01`;
}

export function endOfMonth(date: LocalDate): LocalDate {
  const [y, m] = date.split('-').map(Number) as [number, number];
  return fromUtcDays(Date.UTC(y, m, 0) / 86_400_000);
}

export function timeToMinutes(time: LocalTime): number {
  const [h, m] = time.split(':').map(Number) as [number, number];
  return h * 60 + m;
}

export function minutesToTime(minutes: number): LocalTime {
  const normalized = ((minutes % 1440) + 1440) % 1440;
  return `${pad(Math.floor(normalized / 60))}:${pad(normalized % 60)}`;
}

/**
 * The instant of a wall-clock time in the device's current zone. In the
 * spring-forward gap (e.g. 03:30 that never happens) JS moves it forward.
 */
export function toInstant(date: LocalDate, time: LocalTime = '00:00'): Date {
  const [y, m, d] = date.split('-').map(Number) as [number, number, number];
  const [h, min] = time.split(':').map(Number) as [number, number];
  return new Date(y, m - 1, d, h, min, 0, 0);
}

/** Parses "ДД.ММ.РРРР" (also "/" or "-" separators, one-digit day/month). */
export function parseUserDate(input: string): LocalDate | null {
  const match = /^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/.exec(input.trim());
  if (!match) return null;
  const value = `${match[3]}-${pad(Number(match[2]))}-${pad(Number(match[1]))}`;
  return isLocalDate(value) ? value : null;
}

/** Parses "ГГ:ХХ" (also "9:05", "09.05", "0905"). */
export function parseUserTime(input: string): LocalTime | null {
  const match = /^(\d{1,2})[:.]?(\d{2})$/.exec(input.trim());
  if (!match) return null;
  const value = `${pad(Number(match[1]))}:${match[2]}`;
  return isLocalTime(value) ? value : null;
}

/** "17.12.2026" — for input fields. */
export function formatUserDate(date: LocalDate): string {
  const [y, m, d] = date.split('-');
  return `${d}.${m}.${y}`;
}

/** Is `time` within [start, end) on a 24h clock; handles ranges over midnight. */
export function isWithinTimeRange(time: LocalTime, start: LocalTime, end: LocalTime): boolean {
  const t = timeToMinutes(time);
  const s = timeToMinutes(start);
  const e = timeToMinutes(end);
  if (s === e) return false;
  return s < e ? t >= s && t < e : t >= s || t < e;
}
