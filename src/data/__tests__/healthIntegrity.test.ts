/**
 * @jest-environment node
 *
 * Integrity of «Моє здоров’я» with foreign keys OFF (as in the app): the
 * triggers of migration 004 reject dangling references and complete
 * deletions, the repositories refuse to "update" a deleted record, and
 * migration 004 cleans references left by earlier builds. Synthetic data.
 */
import { createTestDatabase } from '../../../test/nodeSqliteExecutor';
import type { SqlExecutor } from '../db/executor';
import { migrate } from '../db/migrate';
import {
  createAttachmentRepository,
  createExaminationRepository,
  createHealthPreferencesRepository,
  createProcedureRepository,
} from '../repositories/healthRecordRepository';
import { createLabRepository } from '../repositories/labRepository';
import { RecordNotFoundError } from '../repositories/rowHelpers';
import { createStoneRepository } from '../repositories/stoneRepository';
import { createSymptomRepository } from '../repositories/symptomRepository';
import { createWellbeingRepository } from '../repositories/wellbeingRepository';
import { medicalMigrations } from '../secure/migrations';
import { seriesByUnit } from '@/domain/labs';

const ALLOW_UPLOADS = { allowUploads: true };

async function setup(version = medicalMigrations.length) {
  const db = createTestDatabase();
  // node:sqlite enables foreign keys by default; the app's medical connection does not.
  await db.execAsync('PRAGMA foreign_keys = OFF');
  await migrate(db, medicalMigrations.slice(0, version));
  const fk = await db.getFirstAsync<{ foreign_keys: number }>('PRAGMA foreign_keys', []);
  expect(fk?.foreign_keys).toBe(0); // the app's medical connection
  return db;
}

/** Every reference in the health tables that points to a missing row. */
async function dangling(db: SqlExecutor): Promise<Record<string, number>> {
  const checks: Record<string, string> = {
    measurementStone: 'SELECT COUNT(*) AS n FROM stone_measurements WHERE stone_id IS NOT NULL AND stone_id NOT IN (SELECT id FROM stones)',
    measurementLinkHalf:
      'SELECT COUNT(*) AS n FROM stone_measurements WHERE (stone_id IS NULL) <> (link_certainty IS NULL)',
    measurementExam:
      'SELECT COUNT(*) AS n FROM stone_measurements WHERE examination_id IS NOT NULL AND examination_id NOT IN (SELECT id FROM examinations)',
    examLinks:
      'SELECT COUNT(*) AS n FROM examination_stones WHERE examination_id NOT IN (SELECT id FROM examinations) OR stone_id NOT IN (SELECT id FROM stones)',
    procedureLinks:
      'SELECT COUNT(*) AS n FROM procedure_stones WHERE procedure_id NOT IN (SELECT id FROM procedures) OR stone_id NOT IN (SELECT id FROM stones)',
    labResults: 'SELECT COUNT(*) AS n FROM lab_results WHERE indicator_id NOT IN (SELECT id FROM lab_indicators)',
    attachments: `SELECT COUNT(*) AS n FROM attachments WHERE NOT ((owner = 'examination' AND owner_id IN (SELECT id FROM examinations))
      OR (owner = 'procedure' AND owner_id IN (SELECT id FROM procedures))
      OR (owner = 'lab-result' AND owner_id IN (SELECT id FROM lab_results)))`,
    wellbeing:
      'SELECT COUNT(*) AS n FROM wellbeing_logs WHERE symptom_entry_id IS NOT NULL AND symptom_entry_id NOT IN (SELECT id FROM symptom_logs)',
  };
  const out: Record<string, number> = {};
  for (const [name, sql] of Object.entries(checks)) out[name] = (await db.getFirstAsync<{ n: number }>(sql, []))?.n ?? -1;
  // SQLite also checks the declared REFERENCES even while enforcement is off.
  out.foreignKeyCheck = (await db.getAllAsync('PRAGMA foreign_key_check', [])).length;
  return out;
}

const clean = (counts: Record<string, number>) => Object.values(counts).every((n) => n === 0);

async function seed(db: SqlExecutor) {
  const stones = createStoneRepository(db);
  const exams = createExaminationRepository(db);
  const procedures = createProcedureRepository(db);
  const labs = createLabRepository(db);
  const symptoms = createSymptomRepository(db);
  const files = createAttachmentRepository(db, undefined, ALLOW_UPLOADS);
  const s1 = await stones.save({ location: { side: 'left', site: 'kidney' }, composition: { types: [], unknown: false }, status: 'detected' });
  const s2 = await stones.save({ location: { site: 'bladder' }, composition: { types: [], unknown: false }, status: 'unknown' });
  const e1 = await exams.save({ kind: 'ultrasound', date: '2026-02-01', stoneIds: [s1, s2] });
  const m1 = await stones.saveMeasurement({
    date: '2026-02-01',
    dimensionsMm: [6],
    location: { side: 'left', site: 'kidney', zone: 'pelvis' },
    stoneId: s1,
    linkCertainty: 'confirmed',
    examinationId: e1,
  });
  const p1 = await procedures.save({ kind: 'lithotripsy', date: '2026-02-10', stoneIds: [s1] });
  const i1 = await labs.saveIndicator({ name: 'Креатинін', category: 'blood', specimen: 'serum' });
  const r1 = await labs.saveResult({ indicatorId: i1, date: '2026-02-01', value: { raw: '80', number: 80 }, unit: 'мкмоль/л' });
  const y1 = await symptoms.save({ date: '2026-02-01', time: '10:00', loggedAt: 1, utcOffsetMin: 0, locations: [], symptoms: [], wellbeing: { level: 'bad' } });
  const file = { fileName: 'x.pdf', mimeType: 'application/pdf', data: new Uint8Array([1]) };
  await files.add('examination', e1, file);
  await files.add('procedure', p1, file);
  await files.add('lab-result', r1, file);
  return { s1, s2, e1, m1, p1, i1, r1, y1 };
}

const count = async (db: SqlExecutor, table: string) => (await db.getFirstAsync<{ n: number }>(`SELECT COUNT(*) AS n FROM ${table}`, []))?.n;

describe('deletions without foreign keys', () => {
  it('raw SQL deletes leave no dangling references (triggers complete them)', async () => {
    const db = await setup();
    const ids = await seed(db);
    expect(clean(await dangling(db))).toBe(true);

    // Bypassing the repositories on purpose.
    await db.runAsync('DELETE FROM stones WHERE id = ?', [ids.s1]);
    await db.runAsync('DELETE FROM examinations WHERE id = ?', [ids.e1]);
    await db.runAsync('DELETE FROM procedures WHERE id = ?', [ids.p1]);
    await db.runAsync('DELETE FROM lab_indicators WHERE id = ?', [ids.i1]);
    await db.runAsync('DELETE FROM symptom_logs WHERE id = ?', [ids.y1]);

    expect(await dangling(db)).toEqual(Object.fromEntries(Object.keys(await dangling(db)).map((k) => [k, 0])));
    expect(await count(db, 'attachments')).toBe(0);
    expect(await count(db, 'lab_results')).toBe(0);
    expect(await count(db, 'wellbeing_logs')).toBe(0);
    // The measurement survives, unlinked.
    const [m] = await createStoneRepository(db).measurements();
    expect(m).toMatchObject({ id: ids.m1, dimensionsMm: [6] });
    expect(m?.stoneId).toBeUndefined();
    expect(m?.examinationId).toBeUndefined();
    await db.closeAsync();
  });

  it('repository deletes in any order keep the database consistent', async () => {
    const db = await setup();
    const ids = await seed(db);
    await createExaminationRepository(db).remove(ids.e1);
    await createStoneRepository(db).remove(ids.s2);
    await createLabRepository(db).removeResult(ids.r1);
    await createSymptomRepository(db).remove(ids.y1);
    await createProcedureRepository(db).remove(ids.p1);
    await createStoneRepository(db).remove(ids.s1);
    await createLabRepository(db).removeIndicator(ids.i1);
    expect(clean(await dangling(db))).toBe(true);
    for (const table of ['stones', 'examinations', 'examination_stones', 'procedure_stones', 'procedures', 'lab_results', 'lab_indicators', 'attachments', 'symptom_logs', 'wellbeing_logs']) {
      expect(await count(db, table)).toBe(0);
    }
    expect(await count(db, 'stone_measurements')).toBe(1);
    await db.closeAsync();
  });
});

describe('references to missing records are rejected', () => {
  it('in every health table, leaving nothing behind', async () => {
    const db = await setup();
    const ids = await seed(db);
    const missing = 9999;
    const attempts: [string, () => Promise<unknown>][] = [
      ['measurement → stone', () => createStoneRepository(db).saveMeasurement({ date: '2026-03-01', dimensionsMm: [3], location: {}, stoneId: missing, linkCertainty: 'probable' })],
      ['measurement → exam', () => createStoneRepository(db).saveMeasurement({ date: '2026-03-01', dimensionsMm: [3], location: {}, examinationId: missing })],
      ['link → stone', () => createStoneRepository(db).linkMeasurement(ids.m1, { stoneId: missing, certainty: 'confirmed' })],
      ['link without certainty', () => db.runAsync('UPDATE stone_measurements SET link_certainty = NULL WHERE id = ?', [ids.m1])],
      ['exam link', () => db.runAsync('INSERT INTO examination_stones (examination_id, stone_id) VALUES (?, ?)', [missing, ids.s1])],
      ['procedure link', () => db.runAsync('INSERT INTO procedure_stones (procedure_id, stone_id) VALUES (?, ?)', [ids.p1, missing])],
      ['lab result', () => createLabRepository(db).saveResult({ indicatorId: missing, date: '2026-03-01', value: { raw: '1', number: 1 } })],
      ['wellbeing → diary', () => db.runAsync("INSERT INTO wellbeing_logs (local_date, local_time, logged_at, level, source, symptom_entry_id) VALUES ('2026-03-01', '10:00', 1, 'ok', 'diary', ?)", [missing])],
      ['attachment', () => createAttachmentRepository(db, undefined, ALLOW_UPLOADS).add('procedure', missing, { fileName: 'x.pdf', mimeType: 'application/pdf', data: new Uint8Array([1]) })],
    ];
    for (const [name, attempt] of attempts) {
      const error = await attempt().then(() => null, (e: unknown) => e);
      expect([name, String(error)]).toEqual([name, expect.stringContaining('integrity')]);
    }
    expect(clean(await dangling(db))).toBe(true);
    await db.closeAsync();
  });

  it('saving a record deleted on another screen fails instead of creating orphans', async () => {
    const db = await setup();
    const ids = await seed(db);
    const exams = createExaminationRepository(db);
    const symptoms = createSymptomRepository(db);
    await exams.remove(ids.e1);
    await expect(exams.save({ kind: 'ct', date: '2026-03-01', stoneIds: [ids.s1] }, ids.e1)).rejects.toBeInstanceOf(RecordNotFoundError);
    await symptoms.remove(ids.y1);
    await expect(
      symptoms.save({ date: '2026-02-01', time: '10:00', loggedAt: 1, utcOffsetMin: 0, locations: [], symptoms: [], wellbeing: { level: 'okay' } }, ids.y1),
    ).rejects.toBeInstanceOf(RecordNotFoundError);
    await createStoneRepository(db).remove(ids.s2);
    await expect(
      createStoneRepository(db).save({ location: {}, composition: { types: [], unknown: false }, status: 'unknown' }, ids.s2),
    ).rejects.toBeInstanceOf(RecordNotFoundError);
    expect(clean(await dangling(db))).toBe(true);
    expect(await count(db, 'examination_stones')).toBe(0);
    expect(await count(db, 'wellbeing_logs')).toBe(0);
    await db.closeAsync();
  });
});

describe('migration 004', () => {
  it('cleans references left dangling by earlier builds and keeps the records', async () => {
    const db = await setup(3);
    await db.execAsync(`
      INSERT INTO stones (id, status, created_at, updated_at) VALUES (1, 'detected', 1, 1);
      INSERT INTO examinations (id, kind, local_date, created_at, updated_at) VALUES (1, 'ct', '2026-01-01', 1, 1);
      INSERT INTO stone_measurements (local_date, dimensions_mm, stone_id, link_certainty, examination_id, created_at, updated_at)
        VALUES ('2026-01-01', '[5]', 77, 'confirmed', 88, 1, 1);
      INSERT INTO examination_stones VALUES (1, 77), (88, 1), (1, 1);
      INSERT INTO procedure_stones VALUES (5, 1);
      INSERT INTO lab_results (indicator_id, local_date, value_raw, created_at, updated_at) VALUES (66, '2026-01-01', '5', 1, 1);
      INSERT INTO attachments (owner, owner_id, file_name, mime_type, size_bytes, data, added_at)
        VALUES ('examination', 44, 'x.pdf', 'application/pdf', 1, x'01', 1);
      INSERT INTO wellbeing_logs (local_date, local_time, logged_at, level, source, symptom_entry_id)
        VALUES ('2026-01-01', '10:00', 1, 'bad', 'diary', 55);
    `);
    expect(clean(await dangling(db))).toBe(false);

    await migrate(db, medicalMigrations);
    expect(await dangling(db)).toEqual(Object.fromEntries(Object.keys(await dangling(db)).map((k) => [k, 0])));
    expect(await count(db, 'stone_measurements')).toBe(1);
    expect(await count(db, 'examination_stones')).toBe(1);
    // The orphaned diary mark is kept as an ordinary wellbeing mark.
    const [mark] = await createWellbeingRepository(db).inRange('2026-01-01', '2026-01-01');
    expect(mark).toMatchObject({ level: 'bad' });
    expect(mark?.symptomEntryId).toBeUndefined();
    await db.closeAsync();
  });
});

describe('lab values and series', () => {
  it('never reads «<5» as the number 5, even if a number was stored', async () => {
    const db = await setup();
    const labs = createLabRepository(db);
    const i = await labs.saveIndicator({ name: 'Білок', category: 'urine-general', specimen: 'urine-spot' });
    await labs.saveResult({ indicatorId: i, date: '2026-01-01', value: { raw: '<5', number: 5 }, unit: 'мг/л' });
    await db.runAsync("UPDATE lab_results SET value_number = 5 WHERE value_raw = '<5'", []);
    const [r] = await labs.results();
    expect(r?.value).toEqual({ raw: '<5' });
    expect(seriesByUnit([r!])).toEqual([]);
    expect(seriesByUnit([{ ...r!, value: { raw: '<5', number: 5 } }])).toEqual([]);
    await db.closeAsync();
  });

  it('charts different methods and units separately', async () => {
    const db = await setup();
    const labs = createLabRepository(db);
    const i = await labs.saveIndicator({ name: 'Креатинін', category: 'blood', specimen: 'serum' });
    for (const [date, raw, unit, method] of [
      ['2026-01-01', '80', 'мкмоль/л', 'Яффе'],
      ['2026-02-01', '82', 'мкмоль/л', 'ферментативний'],
      ['2026-03-01', '84', 'мкмоль/л', 'яффе'],
      ['2026-04-01', '0,9', 'мг/дл', 'Яффе'],
      ['2026-05-01', '86', 'мкмоль/л', undefined],
    ] as const) {
      await labs.saveResult({ indicatorId: i, date, value: { raw, number: Number(raw.replace(',', '.')) }, unit, method });
    }
    const series = seriesByUnit(await labs.results());
    expect(series.map((s) => [s.unit, s.method, s.points.map((p) => p.value)])).toEqual([
      ['мкмоль/л', 'Яффе', [80, 84]],
      ['мкмоль/л', 'ферментативний', [82]],
      ['мг/дл', 'Яффе', [0.9]],
      ['мкмоль/л', '', [86]],
    ]);
    await db.closeAsync();
  });

  it('does not change the specimen of an indicator that has results', async () => {
    const db = await setup();
    const labs = createLabRepository(db);
    const i = await labs.saveIndicator({ name: 'Кальцій', category: 'blood', specimen: 'serum' });
    await labs.saveIndicator({ name: 'Кальцій', category: 'blood', specimen: 'plasma' }, i); // no results yet: allowed
    await labs.saveResult({ indicatorId: i, date: '2026-01-01', value: { raw: '2,4', number: 2.4 }, unit: 'ммоль/л' });
    await expect(labs.saveIndicator({ name: 'Кальцій', category: 'blood', specimen: 'serum' }, i)).rejects.toThrow(/fixed/);
    await labs.saveIndicator({ name: 'Кальцій загальний', category: 'blood', specimen: 'plasma' }, i); // renaming is fine
    expect((await labs.indicators())[0]).toMatchObject({ name: 'Кальцій загальний', specimen: 'plasma' });
    await db.closeAsync();
  });
});

describe('test-data acknowledgement', () => {
  it('is stored in the medical database (and so deleted with it)', async () => {
    const db = await setup();
    const prefs = createHealthPreferencesRepository(db, () => 42);
    expect(await prefs.testDataAcknowledgedAt()).toBeUndefined();
    await prefs.acknowledgeTestData();
    await prefs.acknowledgeTestData();
    expect(await prefs.testDataAcknowledgedAt()).toBe(42);
    await db.closeAsync();
  });
});
