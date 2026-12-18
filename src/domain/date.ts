/**
 * Ukrainian date formatting without depending on the device's Intl data,
 * so the output is identical on every platform and in tests.
 */

const WEEKDAYS = ['неділя', 'понеділок', 'вівторок', 'середа', 'четвер', 'п’ятниця', 'субота'] as const;

/** Month names in the genitive case, as used in dates ("17 грудня"). */
const MONTHS_GENITIVE = [
  'січня',
  'лютого',
  'березня',
  'квітня',
  'травня',
  'червня',
  'липня',
  'серпня',
  'вересня',
  'жовтня',
  'листопада',
  'грудня',
] as const;

/** Formats a date as "середа, 17 грудня". */
export function formatLongDate(date: Date): string {
  const weekday = WEEKDAYS[date.getDay()];
  const month = MONTHS_GENITIVE[date.getMonth()];
  return `${weekday}, ${date.getDate()} ${month}`;
}

/** Capitalizes the first letter, e.g. for a subtitle at the start of a line. */
export function capitalize(text: string): string {
  return text.length === 0 ? text : text.charAt(0).toLocaleUpperCase('uk') + text.slice(1);
}

const MONTHS_SHORT = ['січ', 'лют', 'бер', 'квіт', 'трав', 'черв', 'лип', 'серп', 'вер', 'жовт', 'лист', 'груд'] as const;
const WEEKDAYS_SHORT = ['нд', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'] as const;

function parts(localDate: string) {
  const [y, m, d] = localDate.split('-').map(Number) as [number, number, number];
  return { y, m, d, weekday: new Date(Date.UTC(y, m - 1, d)).getUTCDay() };
}

/** `YYYY-MM-DD` → "четвер, 17 грудня". */
export function formatLocalDateLong(localDate: string): string {
  const { m, d, weekday } = parts(localDate);
  return `${WEEKDAYS[weekday]}, ${d} ${MONTHS_GENITIVE[m - 1]}`;
}

/** `YYYY-MM-DD` → "17 грудня 2026" (year only when it differs from `currentYear`). */
export function formatDayMonth(localDate: string, currentYear?: number): string {
  const { y, m, d } = parts(localDate);
  const base = `${d} ${MONTHS_GENITIVE[m - 1]}`;
  return currentYear === undefined || currentYear === y ? base : `${base} ${y}`;
}

/** `YYYY-MM-DD` → "17 груд". */
export function formatDayMonthShort(localDate: string): string {
  const { m, d } = parts(localDate);
  return `${d} ${MONTHS_SHORT[m - 1]}`;
}

/** `YYYY-MM-DD` → "чт". */
export function formatWeekdayShort(localDate: string): string {
  return WEEKDAYS_SHORT[parts(localDate).weekday] ?? '';
}
