/**
 * @jest-environment node
 */
import { createTestDatabase } from '../../../test/nodeSqliteExecutor';
import { migrate } from '../db/migrate';
import { createAppointmentRepository } from '../repositories/appointmentRepository';
import { createDashboardRepository } from '../repositories/dashboardRepository';
import { createMedicationRepository } from '../repositories/medicationRepository';
import { createReminderRepository } from '../repositories/reminderRepository';
import { createWaterRepository } from '../repositories/waterRepository';
import { createWellbeingRepository } from '../repositories/wellbeingRepository';
import { medicalMigrations } from '../secure/migrations';
import { defaultDashboardPreferences, defaultReminderSettings, type MedicationInput } from '@/types/care';

async function setup() {
  const db = createTestDatabase();
  await migrate(db, medicalMigrations);
  return db;
}

const write = (date: string, time: string, volumeMl: number, beverageId: string | null = 'water') => ({
  date,
  time,
  volumeMl,
  beverageId,
  loggedAt: Date.UTC(2026, 11, 17, 10),
  utcOffsetMin: 120,
});

describe('migration 002', () => {
  it('moves stage-2 home card and reminder choices out of the profile', async () => {
    const db = createTestDatabase();
    await migrate(db, medicalMigrations.slice(0, 1));
    await db.runAsync(
      `INSERT INTO profile (id, reminders_hydration, reminders_medications, updated_at) VALUES (1, 1, 0, 'x')`,
      [],
    );
    await db.runAsync(`INSERT INTO hidden_home_cards (card_id) VALUES ('records'), ('learning')`, []);
    await migrate(db, medicalMigrations);

    const prefs = await createDashboardRepository(db).get();
    expect(prefs.cardVisibility).toEqual({ appointments: false, learning: false });
    const reminders = await createReminderRepository(db).get();
    expect(reminders.hydration.enabled).toBe(true);
    expect(reminders.medications.enabled).toBe(false);
    expect(await db.getFirstAsync(`SELECT name FROM sqlite_master WHERE name = 'hidden_home_cards'`, [])).toBeNull();
    await db.closeAsync();
  });

  it('starts empty for a new user, with built-in beverages', async () => {
    const db = await setup();
    expect(await createDashboardRepository(db).get()).toEqual(defaultDashboardPreferences());
    expect(await createReminderRepository(db).get()).toEqual(defaultReminderSettings());
    expect((await createWaterRepository(db).beverages()).map((b) => b.id)).toEqual([
      'water',
      'tea',
      'coffee',
      'juice',
      'milk',
      'mineral-water',
      'other',
    ]);
    await db.closeAsync();
  });
});

describe('water repository', () => {
  it('adds, edits, deletes and restores entries; queries by local date', async () => {
    const db = await setup();
    const repo = createWaterRepository(db, () => 1);
    const a = await repo.add(write('2026-12-17', '09:00', 250));
    const b = await repo.add(write('2026-12-17', '08:00', 150, 'tea'));
    await repo.add(write('2026-12-16', '23:59', 500));
    expect((await repo.inRange('2026-12-17', '2026-12-17')).map((l) => l.id)).toEqual([b.id, a.id]);

    const edited = await repo.update(a.id, write('2026-12-16', '21:00', 300, 'juice'));
    expect(edited).toMatchObject({ id: a.id, volumeMl: 300, beverageId: 'juice', date: '2026-12-16' });
    expect((await repo.inRange('2026-12-17', '2026-12-17')).map((l) => l.id)).toEqual([b.id]);

    await repo.remove(b.id);
    expect(await repo.get(b.id)).toBeNull();
    await repo.restore(b);
    expect(await repo.get(b.id)).toEqual(b);
    expect(await repo.firstDate()).toBe('2026-12-16');
    await db.closeAsync();
  });

  it('stores a "no fluid" mark as 0 ml without a beverage', async () => {
    const db = await setup();
    const repo = createWaterRepository(db);
    const mark = await repo.add(write('2026-12-10', '20:00', 0, null));
    expect(mark).toMatchObject({ volumeMl: 0, beverageId: null });
    await db.closeAsync();
  });
});

const medication: MedicationInput = {
  name: 'Препарат А',
  doseAmount: '1',
  doseUnit: 'tablet',
  form: 'tablet',
  frequency: { kind: 'weekdays', days: [5, 1, 3] },
  times: ['20:00', '08:00', '08:00'],
  startDate: '2026-12-01',
  endDate: '2027-01-31',
  doctorInstructions: 'Після їжі',
  notes: 'Купити ще',
  remindersEnabled: true,
};

describe('medication repository', () => {
  it('round-trips a medication with its schedule', async () => {
    const db = await setup();
    const repo = createMedicationRepository(db);
    const saved = await repo.save(medication);
    expect(saved).toEqual({
      ...medication,
      id: saved.id,
      frequency: { kind: 'weekdays', days: [1, 3, 5] },
      times: ['08:00', '20:00'],
    });
    expect(await repo.list()).toEqual([saved]);
    await db.closeAsync();
  });

  it('edits the schedule without duplicating times and keeps marks of unchanged times', async () => {
    const db = await setup();
    const repo = createMedicationRepository(db);
    const saved = await repo.save({ ...medication, frequency: { kind: 'daily' } });
    await repo.setStatus(saved.id, '2026-12-17', '08:00', 'taken');
    await repo.setStatus(saved.id, '2026-12-17', '20:00', 'skipped');

    const edited = await repo.save({ ...medication, frequency: { kind: 'interval', days: 2 }, times: ['08:00', '14:00'] }, saved.id);
    expect(edited.times).toEqual(['08:00', '14:00']);
    expect(edited.frequency).toEqual({ kind: 'interval', days: 2 });
    expect(await repo.list()).toHaveLength(1);
    expect((await repo.logsInRange('2026-12-17', '2026-12-17')).map((l) => [l.time, l.status])).toEqual([
      ['08:00', 'taken'],
      ['20:00', 'skipped'],
    ]);
    await db.closeAsync();
  });

  it('corrects and clears a mark; deleting removes the marks', async () => {
    const db = await setup();
    const repo = createMedicationRepository(db);
    const { id } = await repo.save(medication);
    await repo.setStatus(id, '2026-12-17', '08:00', 'taken');
    await repo.setStatus(id, '2026-12-17', '08:00', 'skipped');
    expect((await repo.logsInRange('2026-12-17', '2026-12-17')).map((l) => l.status)).toEqual(['skipped']);
    await repo.setStatus(id, '2026-12-17', '08:00', null);
    expect(await repo.logsInRange('2026-12-17', '2026-12-17')).toEqual([]);
    await repo.setStatus(id, '2026-12-18', '08:00', 'taken');
    await repo.remove(id);
    expect(await repo.list()).toEqual([]);
    expect(await db.getAllAsync('SELECT * FROM medication_logs', [])).toEqual([]);
    expect(await db.getAllAsync('SELECT * FROM medication_schedules', [])).toEqual([]);
    await db.closeAsync();
  });
});

describe('other repositories', () => {
  it('wellbeing: saves, edits and deletes quick notes', async () => {
    const db = await setup();
    const repo = createWellbeingRepository(db);
    const saved = await repo.save({ date: '2026-12-17', time: '10:00', level: 'okay', note: 'Трохи втома', loggedAt: 5 });
    expect(saved).toMatchObject({ level: 'okay', note: 'Трохи втома', source: 'quick' });
    const edited = await repo.save({ date: '2026-12-17', time: '10:00', level: 'good', loggedAt: 5 }, saved.id);
    expect(edited).toMatchObject({ id: saved.id, level: 'good', note: undefined });
    await repo.remove(saved.id);
    expect(await repo.inRange('2026-12-01', '2026-12-31')).toEqual([]);
    await db.closeAsync();
  });

  it('appointments: saves and edits', async () => {
    const db = await setup();
    const repo = createAppointmentRepository(db);
    const saved = await repo.save({ kind: 'ultrasound', date: '2027-01-10', time: '09:30', location: 'Клініка', reminderOffsetMin: 1440 });
    const edited = await repo.save({ ...saved, time: undefined, reminderOffsetMin: null }, saved.id);
    expect(edited).toEqual({ ...saved, time: undefined, reminderOffsetMin: null });
    await repo.remove(saved.id);
    expect(await repo.list()).toEqual([]);
    await db.closeAsync();
  });

  it('reminders and dashboard round-trip', async () => {
    const db = await setup();
    const reminders = createReminderRepository(db);
    const settings = {
      ...defaultReminderSettings(),
      hydration: { enabled: true, start: '08:30', end: '20:00', intervalMin: 90 },
      quietHours: { enabled: false, start: '23:00', end: '07:00' },
      showDetails: true,
    };
    await reminders.save(settings);
    expect(await reminders.get()).toEqual(settings);

    const dashboard = createDashboardRepository(db);
    const prefs = {
      cardOrder: ['wellbeing', 'hydration'] as ('wellbeing' | 'hydration')[],
      cardVisibility: { nutrition: true, reminders: false },
      quickVolumes: [200, 330],
      defaultBeverage: 'tea',
    };
    await dashboard.save(prefs);
    expect(await dashboard.get()).toEqual(prefs);
    await dashboard.save({ ...prefs, cardOrder: undefined });
    expect((await dashboard.get()).cardOrder).toBeUndefined();
    await db.closeAsync();
  });
});
