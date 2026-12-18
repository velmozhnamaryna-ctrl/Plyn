/**
 * Symptom diary. Records only: no scoring, no triage, nothing that says the
 * state is safe or dangerous.
 */
import type { LocalDate, WellbeingLog } from '@/types/care';
import { PAIN_MAX, PAIN_MIN, type SymptomEntry, type SymptomEntryInput } from '@/types/health';

import { isLocalDate, isLocalTime } from './localDate';

export type SymptomValidationError = 'bad-date' | 'bad-time' | 'future' | 'bad-pain';

export function validateSymptomEntry(
  input: SymptomEntryInput,
  now: { date: LocalDate; time: string },
): SymptomValidationError[] {
  const errors: SymptomValidationError[] = [];
  if (!isLocalDate(input.date)) errors.push('bad-date');
  if (!isLocalTime(input.time)) errors.push('bad-time');
  if (isLocalDate(input.date) && isLocalTime(input.time)) {
    if (input.date > now.date || (input.date === now.date && input.time > now.time)) errors.push('future');
  }
  if (input.pain !== undefined && !(Number.isInteger(input.pain) && input.pain >= PAIN_MIN && input.pain <= PAIN_MAX)) {
    errors.push('bad-pain');
  }
  return errors;
}

export type DiaryItem =
  | { kind: 'symptom'; key: string; date: LocalDate; time: string; entry: SymptomEntry; wellbeing?: WellbeingLog }
  | { kind: 'wellbeing'; key: string; date: LocalDate; time: string; wellbeing: WellbeingLog };

/**
 * One timeline from both sources without duplicates: a wellbeing mark made in
 * the diary belongs to its symptom entry; quick marks from «Сьогодні» are
 * shown on their own. Newest first.
 */
export function buildDiary(entries: readonly SymptomEntry[], wellbeing: readonly WellbeingLog[]): DiaryItem[] {
  const bySymptom = new Map<number, WellbeingLog>();
  for (const log of wellbeing) if (log.symptomEntryId !== undefined) bySymptom.set(log.symptomEntryId, log);
  const items: DiaryItem[] = [
    ...entries.map(
      (entry): DiaryItem => ({
        kind: 'symptom',
        key: `s${entry.id}`,
        date: entry.date,
        time: entry.time,
        entry,
        wellbeing: bySymptom.get(entry.id),
      }),
    ),
    ...wellbeing
      .filter((log) => log.symptomEntryId === undefined)
      .map((log): DiaryItem => ({ kind: 'wellbeing', key: `w${log.id}`, date: log.date, time: log.time, wellbeing: log })),
  ];
  return items.sort((a, b) =>
    a.date !== b.date ? (a.date < b.date ? 1 : -1) : a.time !== b.time ? (a.time < b.time ? 1 : -1) : a.key < b.key ? 1 : -1,
  );
}
