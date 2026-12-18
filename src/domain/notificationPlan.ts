/**
 * Builds the complete list of local notifications from the current data.
 *
 * The scheduler always replaces everything it scheduled before with this
 * plan, and every notification has a deterministic id, so editing a schedule
 * never leaves duplicates behind.
 *
 * Privacy: by default the texts do not name medicines or examinations.
 */
import { DEFAULT_EVENT_TIME } from '@/domain/appointments';
import type {
  Appointment,
  LocalDate,
  LocalTime,
  Medication,
  MedicationLog,
  ReminderSettings,
  Weekday,
} from '@/types/care';

import { addDays, isWithinTimeRange, minutesToTime, timeToMinutes, toInstant, toLocalDate, toLocalTime, weekdayOf } from './localDate';
import { isScheduledOn } from './medications';

export type PlannedTrigger =
  | { type: 'daily'; hour: number; minute: number }
  /** 1 = Monday … 7 = Sunday (converted by the scheduler). */
  | { type: 'weekly'; weekday: Weekday; hour: number; minute: number }
  | { type: 'date'; at: number };

export type NotificationKind = 'hydration' | 'medication' | 'appointment';

export interface PlannedNotification {
  id: string;
  kind: NotificationKind;
  title: string;
  body: string;
  trigger: PlannedTrigger;
  /** Route to open on tap. */
  url: string;
  /** Next delivery, ms; used only to choose what fits the system limit. */
  nextAt: number;
}

export interface NotificationTexts {
  title: string;
  hydration: string;
  medicationPrivate: string;
  medicationDetailed: (name: string, dose: string | undefined) => string;
  appointmentPrivate: string;
  appointmentDetailed: (what: string, when: string, location: string | undefined) => string;
  appointmentWhat: (appointment: Appointment) => string;
  appointmentWhen: (appointment: Appointment) => string;
  dose: (medication: Medication) => string | undefined;
}

/** iOS keeps at most 64 pending local notifications; leave a margin. */
export const MAX_SCHEDULED = 60;
/** How far ahead one-off medication reminders are scheduled. */
export const HORIZON_DAYS = 7;

export interface PlanInput {
  settings: ReminderSettings;
  medications: readonly Medication[];
  medicationLogs: readonly MedicationLog[];
  appointments: readonly Appointment[];
  now: Date;
  texts: NotificationTexts;
}

const PRIORITY: Record<NotificationKind, number> = { appointment: 0, medication: 1, hydration: 2 };

function split(time: LocalTime) {
  const minutes = timeToMinutes(time);
  return { hour: Math.floor(minutes / 60), minute: minutes % 60 };
}

/** Next instant of a daily wall-clock time after `now`. */
function nextDaily(time: LocalTime, now: Date, today: LocalDate): number {
  const at = toInstant(today, time).getTime();
  return at > now.getTime() ? at : toInstant(addDays(today, 1), time).getTime();
}

export function hydrationTimes(settings: ReminderSettings): LocalTime[] {
  const { start, end, intervalMin } = settings.hydration;
  const startMin = timeToMinutes(start);
  let endMin = timeToMinutes(end);
  if (endMin <= startMin) endMin += 1440;
  const times: LocalTime[] = [];
  for (let m = startMin; m <= endMin && times.length < 24; m += intervalMin) {
    const time = minutesToTime(m);
    const quiet = settings.quietHours;
    if (quiet.enabled && isWithinTimeRange(time, quiet.start, quiet.end)) continue;
    times.push(time);
  }
  return [...new Set(times)];
}

export function buildNotificationPlan(input: PlanInput): PlannedNotification[] {
  const { settings, now, texts } = input;
  const today = toLocalDate(now);
  const nowTime = toLocalTime(now);
  const plan: PlannedNotification[] = [];

  if (settings.hydration.enabled) {
    for (const time of hydrationTimes(settings)) {
      plan.push({
        id: `plyn-hydration-${time.replace(':', '')}`,
        kind: 'hydration',
        title: texts.title,
        body: texts.hydration,
        trigger: { type: 'daily', ...split(time) },
        url: '/today',
        nextAt: nextDaily(time, now, today),
      });
    }
  }

  if (settings.medications.enabled) {
    const marked = new Set(input.medicationLogs.map((l) => `${l.medicationId}|${l.date}|${l.time}`));
    for (const medication of input.medications) {
      if (!medication.remindersEnabled || medication.times.length === 0) continue;
      if (medication.endDate !== undefined && medication.endDate < today) continue;
      const body = settings.showDetails
        ? texts.medicationDetailed(medication.name, texts.dose(medication))
        : texts.medicationPrivate;
      const base = { kind: 'medication' as const, title: texts.title, body, url: '/today/medications' };
      const openEnded = medication.endDate === undefined && medication.startDate <= today;

      if (openEnded && medication.frequency.kind === 'daily') {
        for (const time of medication.times) {
          plan.push({
            ...base,
            id: `plyn-med-${medication.id}-${time.replace(':', '')}`,
            trigger: { type: 'daily', ...split(time) },
            nextAt: nextDaily(time, now, today),
          });
        }
        continue;
      }
      if (openEnded && medication.frequency.kind === 'weekdays') {
        for (const weekday of medication.frequency.days) {
          for (const time of medication.times) {
            plan.push({
              ...base,
              id: `plyn-med-${medication.id}-w${weekday}-${time.replace(':', '')}`,
              trigger: { type: 'weekly', weekday, ...split(time) },
              nextAt: nextWeekly(weekday, time, now, today),
            });
          }
        }
        continue;
      }
      // Start/end dates and "every N days": one-off reminders for the next days.
      for (let i = 0; i < HORIZON_DAYS; i++) {
        const date = addDays(today, i);
        if (!isScheduledOn(medication, date)) continue;
        for (const time of medication.times) {
          if (date === today && time <= nowTime) continue;
          if (marked.has(`${medication.id}|${date}|${time}`)) continue;
          const at = toInstant(date, time).getTime();
          plan.push({
            ...base,
            id: `plyn-med-${medication.id}-${date}-${time.replace(':', '')}`,
            trigger: { type: 'date', at },
            nextAt: at,
          });
        }
      }
    }
  }

  if (settings.appointments.enabled) {
    for (const appointment of input.appointments) {
      if (appointment.reminderOffsetMin === null) continue;
      const eventAt = toInstant(appointment.date, appointment.time ?? DEFAULT_EVENT_TIME).getTime();
      const at = eventAt - appointment.reminderOffsetMin * 60_000;
      if (at <= now.getTime()) continue;
      plan.push({
        id: `plyn-appt-${appointment.id}`,
        kind: 'appointment',
        title: texts.title,
        body: settings.showDetails
          ? texts.appointmentDetailed(
              texts.appointmentWhat(appointment),
              texts.appointmentWhen(appointment),
              appointment.location,
            )
          : texts.appointmentPrivate,
        trigger: { type: 'date', at },
        url: '/today/appointments',
        nextAt: at,
      });
    }
  }

  return plan
    .sort((a, b) => PRIORITY[a.kind] - PRIORITY[b.kind] || a.nextAt - b.nextAt || a.id.localeCompare(b.id))
    .slice(0, MAX_SCHEDULED);
}

function nextWeekly(weekday: Weekday, time: LocalTime, now: Date, today: LocalDate): number {
  for (let i = 0; i <= 7; i++) {
    const date = addDays(today, i);
    if (weekdayOf(date) !== weekday) continue;
    const at = toInstant(date, time).getTime();
    if (at > now.getTime()) return at;
  }
  return toInstant(addDays(today, 7), time).getTime();
}

