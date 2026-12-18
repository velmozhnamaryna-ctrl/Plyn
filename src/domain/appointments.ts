/**
 * Examinations and doctor visits entered by the user. The app never schedules
 * examinations or suggests how often to have them.
 */
import type { Appointment, LocalDate, LocalTime } from '@/types/care';

/** An event without a time counts as upcoming for the whole day. */
export function isUpcoming(appointment: Pick<Appointment, 'date' | 'time'>, now: { date: LocalDate; time: LocalTime }): boolean {
  if (appointment.date !== now.date) return appointment.date > now.date;
  return appointment.time === undefined || appointment.time >= now.time;
}

export function sortAppointments<T extends Pick<Appointment, 'date' | 'time' | 'id'>>(list: readonly T[]): T[] {
  return [...list].sort(
    (a, b) => a.date.localeCompare(b.date) || (a.time ?? '').localeCompare(b.time ?? '') || a.id - b.id,
  );
}

export function splitAppointments<T extends Appointment>(
  list: readonly T[],
  now: { date: LocalDate; time: LocalTime },
): { upcoming: T[]; past: T[] } {
  const sorted = sortAppointments(list);
  return {
    upcoming: sorted.filter((a) => isUpcoming(a, now)),
    past: sorted.filter((a) => !isUpcoming(a, now)).reverse(),
  };
}

/** Wall-clock time used for reminders of events without a time. */
export const DEFAULT_EVENT_TIME: LocalTime = '09:00';
