/**
 * Input checks for profile forms. The ranges only catch typos (for example an
 * extra zero); they are not medical norms and never judge the values.
 */

export type ValidationError =
  | 'not-a-number'
  | 'not-an-integer'
  | 'out-of-range'
  | 'future'
  | 'before-birth'
  | 'bad-date-format';

export type Parsed<T> = { ok: true; value: T | undefined } | { ok: false; error: ValidationError };

export const LIMITS = {
  age: { min: 1, max: 120 },
  birthYear: { min: 1900 },
  heightCm: { min: 40, max: 250 },
  weightKg: { min: 2, max: 400 },
  fluidTargetMl: { min: 100, max: 10000 },
} as const;

/** Accepts "72", "72,5" or "72.5"; empty input means "not specified". */
export function parseOptionalNumber(
  input: string,
  { min, max, integer = false }: { min: number; max: number; integer?: boolean },
): Parsed<number> {
  const text = input.trim().replace(/\s/g, '').replace(',', '.');
  if (text === '') return { ok: true, value: undefined };
  if (!/^\d+(\.\d+)?$/.test(text)) return { ok: false, error: 'not-a-number' };
  const value = Number(text);
  if (integer && !Number.isInteger(value)) return { ok: false, error: 'not-an-integer' };
  if (value < min || value > max) return { ok: false, error: 'out-of-range' };
  return { ok: true, value };
}

export function parseOptionalYear(
  input: string,
  { now, notBefore }: { now: Date; notBefore?: number },
): Parsed<number> {
  const parsed = parseOptionalNumber(input, { min: 0, max: 9999, integer: true });
  if (!parsed.ok || parsed.value === undefined) return parsed;
  if (parsed.value > now.getFullYear()) return { ok: false, error: 'future' };
  if (parsed.value < LIMITS.birthYear.min) return { ok: false, error: 'out-of-range' };
  if (notBefore !== undefined && parsed.value < notBefore) return { ok: false, error: 'before-birth' };
  return parsed;
}

/** Accepts "РРРР" or "ММ.РРРР" (also "ММ/РРРР"), not in the future. Normalizes to the same form. */
export function parseOptionalMonthYear(input: string, now: Date): Parsed<string> {
  const text = input.trim();
  if (text === '') return { ok: true, value: undefined };
  const match = /^(?:(\d{1,2})[./])?(\d{4})$/.exec(text);
  if (!match) return { ok: false, error: 'bad-date-format' };
  const year = Number(match[2]);
  const month = match[1] === undefined ? undefined : Number(match[1]);
  if (month !== undefined && (month < 1 || month > 12)) return { ok: false, error: 'bad-date-format' };
  if (year < LIMITS.birthYear.min) return { ok: false, error: 'out-of-range' };
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth() + 1;
  if (year > currentYear || (year === currentYear && month !== undefined && month > currentMonth)) {
    return { ok: false, error: 'future' };
  }
  return { ok: true, value: month === undefined ? `${year}` : `${String(month).padStart(2, '0')}.${year}` };
}

/** Trims free text; empty becomes undefined. Long input is capped to keep the DB small. */
export function normalizeText(input: string, maxLength = 2000): string | undefined {
  const text = input.trim();
  return text === '' ? undefined : text.slice(0, maxLength);
}

/** Birth year implied by the age info, used to sanity-check other years. */
export function estimatedBirthYear(
  age: { kind: 'age' | 'birthYear'; value: number } | undefined,
  now: Date,
): number | undefined {
  if (!age) return undefined;
  return age.kind === 'birthYear' ? age.value : now.getFullYear() - age.value - 1;
}
