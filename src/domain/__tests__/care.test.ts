/**
 * @jest-environment node
 */
import { isUpcoming, splitAppointments } from '../appointments';
import {
  addDays,
  dateRange,
  daysBetween,
  endOfMonth,
  isLocalDate,
  isWithinTimeRange,
  parseUserDate,
  parseUserTime,
  startOfWeek,
  weekdayOf,
} from '../localDate';
import { dosesOn, isScheduledOn, validateMedication } from '../medications';
import { buildNotificationPlan, hydrationTimes, MAX_SCHEDULED, type NotificationTexts } from '../notificationPlan';
import { normalizeQuickVolumes, summarizeWater, totalMl, waterProgress } from '../water';
import {
  defaultReminderSettings,
  type Appointment,
  type Medication,
  type ReminderSettings,
  type WaterLog,
} from '@/types/care';

let nextId = 1;
const log = (date: string, volumeMl: number, time = '12:00', beverageId: string | null = 'water'): WaterLog => ({
  id: nextId++,
  volumeMl,
  beverageId,
  date,
  time,
  loggedAt: 0,
  utcOffsetMin: 120,
});

describe('local dates', () => {
  it('does calendar math without time zone drift', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2028-03-01', -1)).toBe('2028-02-29');
    expect(daysBetween('2026-03-28', '2026-03-30')).toBe(2);
    expect(weekdayOf('2026-12-17')).toBe(4); // Thursday
    expect(startOfWeek('2026-12-17')).toBe('2026-12-14');
    expect(endOfMonth('2027-02-10')).toBe('2027-02-28');
    expect(dateRange('2026-12-30', '2027-01-02')).toEqual(['2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02']);
    expect(isLocalDate('2026-02-30')).toBe(false);
  });

  it('parses user input', () => {
    expect(parseUserDate('5.1.2027')).toBe('2027-01-05');
    expect(parseUserDate('31.02.2027')).toBeNull();
    expect(parseUserTime('9:05')).toBe('09:05');
    expect(parseUserTime('2130')).toBe('21:30');
    expect(parseUserTime('24:00')).toBeNull();
    expect(isWithinTimeRange('23:00', '22:00', '08:00')).toBe(true);
    expect(isWithinTimeRange('07:59', '22:00', '08:00')).toBe(true);
    expect(isWithinTimeRange('08:00', '22:00', '08:00')).toBe(false);
  });
});

describe('fluid', () => {
  it('sums volumes', () => {
    expect(totalMl([log('2026-12-17', 250), log('2026-12-17', 150), log('2026-12-17', 333)])).toBe(733);
  });

  it('shows progress only for a doctor-agreed target and never above 100 %', () => {
    expect(waterProgress(1200, undefined)).toBeNull();
    expect(waterProgress(1000, 2000)).toEqual({ percent: 50, reached: false, fill: 0.5 });
    expect(waterProgress(1999, 2000)?.percent).toBe(99);
    expect(waterProgress(3500, 2000)).toEqual({ percent: 100, reached: true, fill: 1 });
  });

  it('separates days without records from days with zero fluid', () => {
    const logs = [
      log('2026-12-14', 500),
      log('2026-12-14', 250, '18:00', 'tea'),
      log('2026-12-16', 0, '20:00', null),
      log('2026-12-17', 1000),
      log('2026-12-25', 999), // outside the period
    ];
    const summary = summarizeWater(logs, '2026-12-14', '2026-12-17');
    expect(summary.days.map((d) => d.totalMl)).toEqual([750, null, 0, 1000]);
    expect(summary.recordedDays).toBe(3);
    expect(summary.totalMl).toBe(1750);
    expect(summary.averageMl).toBe(583);
    expect(summary.maxDayMl).toBe(1000);
    expect(summary.days[0]?.entries.map((e) => e.time)).toEqual(['12:00', '18:00']);
  });

  it('has no average without records', () => {
    expect(summarizeWater([], '2026-12-01', '2026-12-31')).toMatchObject({ averageMl: null, recordedDays: 0 });
  });

  it('validates quick volumes', () => {
    expect(normalizeQuickVolumes([500, 150, 250, 150])).toEqual([150, 250, 500]);
    expect(normalizeQuickVolumes([5])).toBeNull();
    expect(normalizeQuickVolumes([])).toBeNull();
    expect(normalizeQuickVolumes([100, 200, 300, 400, 500])).toBeNull();
  });
});

const med = (patch: Partial<Medication> = {}): Medication => ({
  id: 1,
  name: 'Препарат А',
  doseAmount: '1',
  doseUnit: 'tablet',
  frequency: { kind: 'daily' },
  times: ['08:00', '20:00'],
  startDate: '2026-12-10',
  remindersEnabled: true,
  ...patch,
});

describe('medications', () => {
  it('follows the schedule as entered', () => {
    const every3 = med({ frequency: { kind: 'interval', days: 3 } });
    expect(['2026-12-10', '2026-12-11', '2026-12-13'].map((d) => isScheduledOn(every3, d))).toEqual([true, false, true]);
    const weekdays = med({ frequency: { kind: 'weekdays', days: [1, 3] } });
    expect(isScheduledOn(weekdays, '2026-12-14')).toBe(true); // Monday
    expect(isScheduledOn(weekdays, '2026-12-15')).toBe(false);
    const ended = med({ endDate: '2026-12-12' });
    expect(isScheduledOn(ended, '2026-12-13')).toBe(false);
    expect(isScheduledOn(med(), '2026-12-09')).toBe(false);
  });

  it('derives planned and unmarked statuses and keeps recorded ones', () => {
    const now = { date: '2026-12-17', time: '12:00' };
    const logs = [{ medicationId: 1, date: '2026-12-16', time: '08:00', status: 'taken' as const, recordedAt: 0 }];
    expect(dosesOn([med()], logs, '2026-12-17', now).map((d) => d.status)).toEqual(['unmarked', 'planned']);
    expect(dosesOn([med()], logs, '2026-12-16', now).map((d) => d.status)).toEqual(['taken', 'unmarked']);
    expect(dosesOn([med()], [], '2026-12-18', now).map((d) => d.status)).toEqual(['planned', 'planned']);
    expect(dosesOn([med({ times: [] })], [], '2026-12-17', now)).toEqual([
      expect.objectContaining({ time: null, status: 'planned' }),
    ]);
  });

  it('validates input', () => {
    const { id: _id, ...input } = med();
    expect(validateMedication(input)).toEqual([]);
    expect(validateMedication({ ...input, name: ' ', endDate: '2026-12-01' })).toEqual([
      'name-required',
      'end-before-start',
    ]);
    expect(validateMedication({ ...input, frequency: { kind: 'interval', days: 1 } })).toEqual(['bad-interval']);
    expect(validateMedication({ ...input, frequency: { kind: 'weekdays', days: [] } })).toEqual(['no-weekdays']);
  });
});

describe('appointments', () => {
  const appt = (date: string, time?: string, id = 1): Appointment => ({
    id,
    kind: 'ultrasound',
    date,
    time,
    reminderOffsetMin: null,
  });
  it('treats an event without a time as upcoming all day', () => {
    const now = { date: '2026-12-17', time: '18:00' };
    expect(isUpcoming(appt('2026-12-17'), now)).toBe(true);
    expect(isUpcoming(appt('2026-12-17', '10:00'), now)).toBe(false);
    const { upcoming, past } = splitAppointments(
      [appt('2027-01-10', undefined, 1), appt('2026-12-20', '09:00', 2), appt('2026-11-01', undefined, 3)],
      now,
    );
    expect(upcoming.map((a) => a.id)).toEqual([2, 1]);
    expect(past.map((a) => a.id)).toEqual([3]);
  });
});

const texts: NotificationTexts = {
  title: 'плин',
  hydration: 'Час для води',
  medicationPrivate: 'Час для запланованого прийому',
  medicationDetailed: (name, dose) => `${name} ${dose ?? ''}`.trim(),
  appointmentPrivate: 'Нагадування про подію',
  appointmentDetailed: (what, when) => `${what} ${when}`,
  appointmentWhat: () => 'УЗД',
  appointmentWhen: (a) => a.date,
  dose: (m) => m.doseAmount,
};

const settings = (patch: Partial<ReminderSettings> = {}): ReminderSettings => ({
  ...defaultReminderSettings(),
  ...patch,
});

describe('notification plan', () => {
  const now = new Date(2026, 11, 17, 12, 0);

  it('is empty when every type is off', () => {
    expect(buildNotificationPlan({ settings: settings(), medications: [med()], medicationLogs: [], appointments: [], now, texts })).toEqual([]);
  });

  it('skips quiet hours for hydration', () => {
    const s = settings({
      hydration: { enabled: true, start: '07:00', end: '23:00', intervalMin: 120 },
      quietHours: { enabled: true, start: '22:00', end: '08:00' },
    });
    expect(hydrationTimes(s)).toEqual(['09:00', '11:00', '13:00', '15:00', '17:00', '19:00', '21:00']);
    expect(hydrationTimes({ ...s, quietHours: { ...s.quietHours, enabled: false } })).toContain('23:00');
  });

  it('hides medicine names unless the user allows details', () => {
    const base = { medications: [med()], medicationLogs: [], appointments: [], now, texts };
    const hidden = buildNotificationPlan({ ...base, settings: settings({ medications: { enabled: true } }) });
    expect(hidden.map((n) => n.body)).toEqual(['Час для запланованого прийому', 'Час для запланованого прийому']);
    expect(JSON.stringify(hidden)).not.toContain('Препарат');
    const shown = buildNotificationPlan({
      ...base,
      settings: settings({ medications: { enabled: true }, showDetails: true }),
    });
    expect(shown[0]?.body).toBe('Препарат А 1');
  });

  it('uses repeating triggers for open-ended schedules and one-off ones otherwise', () => {
    const s = settings({ medications: { enabled: true } });
    const daily = buildNotificationPlan({ settings: s, medications: [med()], medicationLogs: [], appointments: [], now, texts });
    expect(daily.map((n) => [n.id, n.trigger])).toEqual([
      ['plyn-med-1-2000', { type: 'daily', hour: 20, minute: 0 }],
      ['plyn-med-1-0800', { type: 'daily', hour: 8, minute: 0 }],
    ]);
    const weekly = buildNotificationPlan({
      settings: s,
      medications: [med({ frequency: { kind: 'weekdays', days: [1] }, times: ['09:00'] })],
      medicationLogs: [],
      appointments: [],
      now,
      texts,
    });
    expect(weekly.map((n) => n.trigger)).toEqual([{ type: 'weekly', weekday: 1, hour: 9, minute: 0 }]);
    const limited = buildNotificationPlan({
      settings: s,
      medications: [med({ endDate: '2026-12-19', times: ['08:00'] })],
      medicationLogs: [{ medicationId: 1, date: '2026-12-18', time: '08:00', status: 'taken', recordedAt: 0 }],
      appointments: [],
      now,
      texts,
    });
    // 17th 08:00 is past, 18th is already marked, so only the 19th remains.
    expect(limited.map((n) => n.id)).toEqual(['plyn-med-1-2026-12-19-0800']);
  });

  it('produces the same ids after an edit, so nothing is duplicated', () => {
    const s = settings({ medications: { enabled: true } });
    const before = buildNotificationPlan({ settings: s, medications: [med()], medicationLogs: [], appointments: [], now, texts });
    const after = buildNotificationPlan({
      settings: s,
      medications: [med({ times: ['20:00', '08:00'] })],
      medicationLogs: [],
      appointments: [],
      now,
      texts,
    });
    expect(after.map((n) => n.id).sort()).toEqual(before.map((n) => n.id).sort());
    expect(new Set(after.map((n) => n.id)).size).toBe(after.length);
  });

  it('reminds about appointments before the event, never in the past', () => {
    const appointments: Appointment[] = [
      { id: 7, kind: 'ultrasound', date: '2026-12-18', time: '10:00', reminderOffsetMin: 1440 },
      { id: 8, kind: 'lab', date: '2026-12-17', time: '12:30', reminderOffsetMin: 60 },
      { id: 9, kind: 'ct', date: '2026-12-20', reminderOffsetMin: null },
    ];
    const plan = buildNotificationPlan({
      settings: settings({ appointments: { enabled: true } }),
      medications: [],
      medicationLogs: [],
      appointments,
      now,
      texts,
    });
    // At 12:00 both reminders (10:00 and 11:30) are already in the past.
    expect(plan).toEqual([]);
    const later = buildNotificationPlan({
      settings: settings({ appointments: { enabled: true } }),
      medications: [],
      medicationLogs: [],
      appointments,
      now: new Date(2026, 11, 17, 9, 0),
      texts,
    });
    expect(later.map((n) => n.id)).toEqual(['plyn-appt-7', 'plyn-appt-8']);
    expect(later[0]?.trigger).toEqual({ type: 'date', at: new Date(2026, 11, 17, 10, 0).getTime() });
  });

  it('stays within the system limit, appointments first', () => {
    const many = Array.from({ length: 20 }, (_, i) => med({ id: i + 1, times: ['08:00', '14:00', '20:00'] }));
    const plan = buildNotificationPlan({
      settings: settings({
        medications: { enabled: true },
        appointments: { enabled: true },
        hydration: { enabled: true, start: '08:00', end: '20:00', intervalMin: 60 },
      }),
      medications: many,
      medicationLogs: [],
      appointments: [{ id: 1, kind: 'ct', date: '2027-01-05', reminderOffsetMin: 1440 }],
      now,
      texts,
    });
    expect(plan).toHaveLength(MAX_SCHEDULED);
    expect(plan[0]?.kind).toBe('appointment');
  });
});
