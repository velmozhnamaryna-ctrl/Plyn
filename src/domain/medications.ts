/**
 * Medication schedule as prescribed by the doctor and entered by the user.
 *
 * The app only reflects the schedule and what the user marked. It never
 * suggests medicines, calculates or changes doses, alters the schedule or
 * advises to make up for a missed dose.
 */
import type {
  DoseStatus,
  LocalDate,
  LocalTime,
  Medication,
  MedicationFrequency,
  MedicationInput,
  MedicationLog,
  Weekday,
} from '@/types/care';

import { daysBetween, isLocalDate, isLocalTime, weekdayOf } from './localDate';

export const MAX_INTERVAL_DAYS = 60;
export const MAX_TIMES_PER_DAY = 8;

export function isActiveOn(medication: Pick<Medication, 'startDate' | 'endDate'>, date: LocalDate): boolean {
  return date >= medication.startDate && (medication.endDate === undefined || date <= medication.endDate);
}

export function isScheduledOn(medication: Pick<Medication, 'startDate' | 'endDate' | 'frequency'>, date: LocalDate): boolean {
  if (!isActiveOn(medication, date)) return false;
  const { frequency } = medication;
  switch (frequency.kind) {
    case 'daily':
      return true;
    case 'interval':
      return daysBetween(medication.startDate, date) % frequency.days === 0;
    case 'weekdays':
      return frequency.days.includes(weekdayOf(date));
  }
}

export interface DoseOccurrence {
  medication: Medication;
  date: LocalDate;
  /** Scheduled time; `null` for medicines without a fixed time. */
  time: LocalTime | null;
  status: DoseStatus;
}

/** Key used to store a mark for a medicine without a fixed time. */
export const ANY_TIME = '--:--';

/**
 * Doses for a date. A past dose without a mark is "unmarked" — never assumed
 * missed or taken.
 */
export function dosesOn(
  medications: readonly Medication[],
  logs: readonly MedicationLog[],
  date: LocalDate,
  now: { date: LocalDate; time: LocalTime },
): DoseOccurrence[] {
  const marks = new Map(logs.filter((l) => l.date === date).map((l) => [`${l.medicationId}|${l.time}`, l.status]));
  const occurrences: DoseOccurrence[] = [];
  for (const medication of medications) {
    if (!isScheduledOn(medication, date)) continue;
    const times: (LocalTime | null)[] = medication.times.length > 0 ? medication.times : [null];
    for (const time of times) {
      const mark = marks.get(`${medication.id}|${time ?? ANY_TIME}`);
      let status: DoseStatus;
      if (mark) status = mark;
      else if (date < now.date) status = 'unmarked';
      else if (date > now.date) status = 'planned';
      else status = time !== null && time < now.time ? 'unmarked' : 'planned';
      occurrences.push({ medication, date, time, status });
    }
  }
  return occurrences.sort(
    (a, b) => (a.time ?? '99:99').localeCompare(b.time ?? '99:99') || a.medication.name.localeCompare(b.medication.name, 'uk'),
  );
}

export type MedicationValidationError =
  | 'name-required'
  | 'bad-start-date'
  | 'bad-end-date'
  | 'end-before-start'
  | 'bad-time'
  | 'too-many-times'
  | 'bad-interval'
  | 'no-weekdays';

export function validateMedication(input: MedicationInput): MedicationValidationError[] {
  const errors: MedicationValidationError[] = [];
  if (input.name.trim() === '') errors.push('name-required');
  if (!isLocalDate(input.startDate)) errors.push('bad-start-date');
  if (input.endDate !== undefined) {
    if (!isLocalDate(input.endDate)) errors.push('bad-end-date');
    else if (isLocalDate(input.startDate) && input.endDate < input.startDate) errors.push('end-before-start');
  }
  if (input.times.some((t) => !isLocalTime(t))) errors.push('bad-time');
  if (input.times.length > MAX_TIMES_PER_DAY) errors.push('too-many-times');
  errors.push(...validateFrequency(input.frequency));
  return errors;
}

function validateFrequency(frequency: MedicationFrequency): MedicationValidationError[] {
  if (frequency.kind === 'interval') {
    const ok = Number.isInteger(frequency.days) && frequency.days >= 2 && frequency.days <= MAX_INTERVAL_DAYS;
    return ok ? [] : ['bad-interval'];
  }
  if (frequency.kind === 'weekdays') return frequency.days.length === 0 ? ['no-weekdays'] : [];
  return [];
}

/** Sorted unique times. */
export function normalizeTimes(times: readonly LocalTime[]): LocalTime[] {
  return [...new Set(times)].sort();
}

export function normalizeWeekdays(days: readonly Weekday[]): Weekday[] {
  return [...new Set(days)].sort((a, b) => a - b);
}
