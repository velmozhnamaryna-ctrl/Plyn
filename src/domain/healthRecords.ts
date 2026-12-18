/**
 * Examinations, procedures and the overview of recent records.
 */
import type { Appointment, LocalDate } from '@/types/care';
import type { Examination, ExaminationInput, LabResult, Procedure, ProcedureInput, Stone, SymptomEntry } from '@/types/health';

import { isLocalDate } from './localDate';

export type RecordValidationError = 'bad-date' | 'future-date';

export function validateExamination(input: ExaminationInput, today: LocalDate): RecordValidationError[] {
  return validateDated(input.date, today);
}

export function validateProcedure(input: ProcedureInput, today: LocalDate): RecordValidationError[] {
  return validateDated(input.date, today);
}

function validateDated(date: string, today: LocalDate): RecordValidationError[] {
  if (!isLocalDate(date)) return ['bad-date'];
  return date > today ? ['future-date'] : [];
}

const byDateDesc = <T extends { date: LocalDate; id: number }>(a: T, b: T) =>
  a.date === b.date ? b.id - a.id : a.date < b.date ? 1 : -1;

export const sortByDateDesc = <T extends { date: LocalDate; id: number }>(list: readonly T[]) => [...list].sort(byDateDesc);

export type RecentRecord =
  | { kind: 'stone'; date?: LocalDate; at: number; stone: Stone }
  | { kind: 'examination'; date: LocalDate; examination: Examination }
  | { kind: 'lab'; date: LocalDate; result: LabResult }
  | { kind: 'symptom'; date: LocalDate; entry: SymptomEntry }
  | { kind: 'procedure'; date: LocalDate; procedure: Procedure };

/**
 * The newest record of each section (at most one per section), newest first.
 * Stones are ordered by when they were last edited.
 */
export function recentRecords(data: {
  stones: readonly Stone[];
  examinations: readonly Examination[];
  labResults: readonly LabResult[];
  symptoms: readonly SymptomEntry[];
  procedures: readonly Procedure[];
}): RecentRecord[] {
  const list: { record: RecentRecord; sortKey: string }[] = [];
  const stone = [...data.stones].sort((a, b) => b.updatedAt - a.updatedAt)[0];
  if (stone) list.push({ record: { kind: 'stone', date: stone.detectedOn, at: stone.updatedAt, stone }, sortKey: stone.detectedOn ?? '' });
  const exam = sortByDateDesc(data.examinations)[0];
  if (exam) list.push({ record: { kind: 'examination', date: exam.date, examination: exam }, sortKey: exam.date });
  const lab = sortByDateDesc(data.labResults)[0];
  if (lab) list.push({ record: { kind: 'lab', date: lab.date, result: lab }, sortKey: lab.date });
  const symptom = [...data.symptoms].sort((a, b) => b.loggedAt - a.loggedAt)[0];
  if (symptom) list.push({ record: { kind: 'symptom', date: symptom.date, entry: symptom }, sortKey: symptom.date });
  const procedure = sortByDateDesc(data.procedures)[0];
  if (procedure) list.push({ record: { kind: 'procedure', date: procedure.date, procedure }, sortKey: procedure.date });
  return list.sort((a, b) => (a.sortKey < b.sortKey ? 1 : a.sortKey > b.sortKey ? -1 : 0)).map((x) => x.record);
}

/** Appointment kinds that are examinations or tests (for «найближчі обстеження»). */
const EXAMINATION_APPOINTMENTS: readonly Appointment['kind'][] = ['ultrasound', 'ct', 'lab', 'consultation'];

export const isHealthAppointment = (a: Appointment) => EXAMINATION_APPOINTMENTS.includes(a.kind);

/** Kind of a journal record to prefill from a past appointment. */
export function examinationKindFor(appointment: Appointment): Examination['kind'] | undefined {
  if (appointment.kind === 'ultrasound') return 'ultrasound';
  if (appointment.kind === 'ct') return 'ct';
  return undefined;
}
