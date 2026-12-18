/**
 * @jest-environment node
 */
import { readFileSync } from 'node:fs';

import { createTestMedicalEnv } from '../../../test/medicalTestDeps';
import { createTestDatabase } from '../../../test/nodeSqliteExecutor';
import { migrate } from '../db/migrate';
import { AttachmentRejectedError, createAttachmentRepository, createExaminationRepository, createProcedureRepository } from '../repositories/healthRecordRepository';
import { createLabRepository } from '../repositories/labRepository';
import { createMedicationRepository } from '../repositories/medicationRepository';
import { createProfileRepository } from '../repositories/profileRepository';
import { createStoneRepository } from '../repositories/stoneRepository';
import { createSymptomRepository, type SymptomSaveInput } from '../repositories/symptomRepository';
import { createWaterRepository } from '../repositories/waterRepository';
import { createWellbeingRepository } from '../repositories/wellbeingRepository';
import { MEDICAL_DATABASE_NAME, destroyMedicalStore, openMedicalStore } from '../secure/medicalStore';
import { medicalMigrations } from '../secure/migrations';
import { emptyProfile } from '@/types/profile';
import type { StoneInput, StoneMeasurementInput } from '@/types/health';

async function setup() {
  const db = createTestDatabase();
  await migrate(db, medicalMigrations);
  return db;
}

const stone = (over: Partial<StoneInput> = {}): StoneInput => ({
  location: { side: 'left', site: 'kidney', zone: 'lower-calyx' },
  composition: { types: [], unknown: true },
  status: 'detected',
  ...over,
});

const measurement = (over: Partial<StoneMeasurementInput> = {}): StoneMeasurementInput => ({
  date: '2026-03-01',
  method: 'ultrasound',
  dimensionsMm: [6, 4.5],
  location: { side: 'left', site: 'kidney' },
  ...over,
});

describe('migrations 003–004', () => {
  it('keeps stage 2 and stage 3 data and adds empty health tables', async () => {
    const db = createTestDatabase();
    await migrate(db, medicalMigrations.slice(0, 2));
    const profile = emptyProfile();
    profile.personal.name = 'Тест';
    profile.history.composition = { types: ['urate'], unknown: false, confirmation: 'lab' };
    await createProfileRepository(db).save(profile);
    await createWaterRepository(db, () => 1).add({
      date: '2026-03-01',
      time: '09:00',
      volumeMl: 250,
      beverageId: 'water',
      loggedAt: 1,
      utcOffsetMin: 120,
    });
    await createWellbeingRepository(db).save({ date: '2026-03-01', time: '10:00', level: 'okay', note: 'нотатка', loggedAt: 2 });
    await createMedicationRepository(db).save({
      name: 'Препарат',
      frequency: { kind: 'daily' },
      times: ['08:00'],
      startDate: '2026-03-01',
      remindersEnabled: true,
    });

    await migrate(db, medicalMigrations);

    expect(await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version', [])).toEqual({ user_version: medicalMigrations.length });
    const kept = await createProfileRepository(db).get();
    expect(kept.personal.name).toBe('Тест');
    expect(kept.history.composition.types).toEqual(['urate']);
    expect(await createWaterRepository(db).inRange('2026-03-01', '2026-03-01')).toHaveLength(1);
    const wellbeing = await createWellbeingRepository(db).inRange('2026-03-01', '2026-03-01');
    expect(wellbeing).toMatchObject([{ level: 'okay', note: 'нотатка', source: 'quick' }]);
    expect(await createMedicationRepository(db).list()).toHaveLength(1);
    for (const table of ['stones', 'stone_measurements', 'examinations', 'lab_results', 'symptom_logs', 'procedures', 'attachments']) {
      expect(await db.getFirstAsync<{ n: number }>(`SELECT count(*) AS n FROM ${table}`, [])).toEqual({ n: 0 });
    }
    await db.closeAsync();
  });
});

describe('stones and measurements', () => {
  it('creates, edits and deletes stones, keeping unknown values unknown', async () => {
    const db = await setup();
    const repo = createStoneRepository(db, () => 5);
    const id = await repo.save(stone({ location: {}, status: 'unknown' }));
    expect(await repo.list()).toEqual([
      { id, location: {}, composition: { types: [], unknown: true }, status: 'unknown', updatedAt: 5 },
    ]);
    await repo.save(
      stone({
        label: 'Камінь 1',
        detectedOn: '2026-02-01',
        composition: { types: ['calcium-oxalate', 'urate'], unknown: false, source: 'stone-analysis', sourceNote: 'лабораторія' },
        notes: 'нотатка',
      }),
      id,
    );
    expect((await repo.list())[0]).toMatchObject({
      label: 'Камінь 1',
      detectedOn: '2026-02-01',
      location: { side: 'left', site: 'kidney', zone: 'lower-calyx' },
      composition: { types: ['calcium-oxalate', 'urate'], unknown: false, source: 'stone-analysis' },
    });
    await repo.remove(id);
    expect(await repo.list()).toEqual([]);
    await db.closeAsync();
  });

  it('keeps measurement history; links only on request and survives stone deletion unlinked', async () => {
    const db = await setup();
    const repo = createStoneRepository(db);
    const s = await repo.save(stone());
    const m1 = await repo.saveMeasurement(measurement({ stoneId: s, linkCertainty: 'confirmed' }));
    const m2 = await repo.saveMeasurement(measurement({ date: '2026-06-01', dimensionsMm: [5] }));
    let list = await repo.measurements();
    expect(list.find((m) => m.id === m2)?.stoneId).toBeUndefined();

    await repo.linkMeasurement(m2, { stoneId: s, certainty: 'probable' });
    list = await repo.measurements();
    expect(list.map((m) => [m.id, m.stoneId, m.linkCertainty, m.dimensionsMm])).toEqual([
      [m1, s, 'confirmed', [6, 4.5]],
      [m2, s, 'probable', [5]],
    ]);

    await repo.linkMeasurement(m2, null);
    expect((await repo.measurements()).find((m) => m.id === m2)?.stoneId).toBeUndefined();

    await repo.remove(s);
    list = await repo.measurements();
    expect(list).toHaveLength(2);
    expect(list.every((m) => m.stoneId === undefined && m.linkCertainty === undefined)).toBe(true);
    await db.closeAsync();
  });
});

describe('examinations and procedures', () => {
  it('stores linked stones and cleans links on deletion', async () => {
    const db = await setup();
    const stones = createStoneRepository(db);
    const exams = createExaminationRepository(db);
    const procedures = createProcedureRepository(db);
    const a = await stones.save(stone());
    const b = await stones.save(stone({ location: { side: 'right', site: 'ureter', zone: 'upper' } }));

    const e = await exams.save({ kind: 'ultrasound', date: '2026-03-01', facility: 'Клініка', conclusion: 'Висновок', stoneIds: [a, b, a, 999] });
    expect(await exams.list()).toMatchObject([{ id: e, kind: 'ultrasound', facility: 'Клініка', stoneIds: [a, b] }]);
    const m = await stones.saveMeasurement(measurement({ examinationId: e }));

    const p = await procedures.save({ date: '2026-03-05', kind: 'lithotripsy', kindNote: 'ДУХЛ', side: 'left', stoneIds: [a] });
    expect(await procedures.list()).toMatchObject([{ id: p, kind: 'lithotripsy', kindNote: 'ДУХЛ', side: 'left', stoneIds: [a] }]);

    await stones.remove(a);
    expect((await exams.list())[0]?.stoneIds).toEqual([b]);
    expect((await procedures.list())[0]?.stoneIds).toEqual([]);

    await exams.remove(e);
    expect(await exams.list()).toEqual([]);
    expect((await stones.measurements()).find((x) => x.id === m)?.examinationId).toBeUndefined();
    await procedures.remove(p);
    expect(await procedures.list()).toEqual([]);
    await db.closeAsync();
  });
});

describe('laboratory results', () => {
  it('keeps raw values, units and the laboratory range as entered', async () => {
    const db = await setup();
    const repo = createLabRepository(db);
    const ind = await repo.saveIndicator({ name: 'Креатинін', category: 'blood', specimen: 'serum', catalogKey: 'blood/creatinine' });
    const r1 = await repo.saveResult({ indicatorId: ind, date: '2026-03-01', value: { raw: '84,5', number: 84.5 }, unit: 'мкмоль/л', referenceRange: '62–106' });
    await repo.saveResult({ indicatorId: ind, date: '2026-04-01', value: { raw: '<5' }, unit: 'мг/дл' });
    expect(await repo.results()).toMatchObject([
      { id: r1, value: { raw: '84,5', number: 84.5 }, unit: 'мкмоль/л', referenceRange: '62–106' },
      { value: { raw: '<5' }, unit: 'мг/дл' },
    ]);
    expect((await repo.results())[1]?.value).not.toHaveProperty('number');

    await repo.removeResult(r1);
    expect(await repo.results()).toHaveLength(1);
    await repo.removeIndicator(ind);
    expect(await repo.indicators()).toEqual([]);
    expect(await repo.results()).toEqual([]);
    await db.closeAsync();
  });
});

describe('symptom diary', () => {
  const entry = (over: Partial<SymptomSaveInput> = {}): SymptomSaveInput => ({
    date: '2026-03-01',
    time: '14:00',
    loggedAt: 10,
    utcOffsetMin: 120,
    locations: ['left-flank', 'left-flank'],
    symptoms: ['nausea'],
    wellbeing: null,
    ...over,
  });

  it('stores pain 0 differently from "not specified"', async () => {
    const db = await setup();
    const repo = createSymptomRepository(db);
    await repo.save(entry({ pain: 0 }));
    await repo.save(entry({ time: '15:00' }));
    const list = await repo.list();
    expect(list[0]?.pain).toBe(0);
    expect(list[1]?.pain).toBeUndefined();
    expect(list[0]?.locations).toEqual(['left-flank']);
    await db.closeAsync();
  });

  it('keeps one wellbeing record per mark, shared with «Сьогодні»', async () => {
    const db = await setup();
    const repo = createSymptomRepository(db);
    const wellbeing = createWellbeingRepository(db);
    const id = await repo.save(entry({ pain: 6, wellbeing: { level: 'discomfort' } }));
    let logs = await wellbeing.inRange('2026-03-01', '2026-03-01');
    expect(logs).toMatchObject([{ level: 'discomfort', source: 'diary', symptomEntryId: id, time: '14:00' }]);

    await repo.save(entry({ time: '14:30', pain: 4, wellbeing: { level: 'okay' } }), id);
    logs = await wellbeing.inRange('2026-03-01', '2026-03-01');
    expect(logs).toHaveLength(1);
    expect(logs[0]).toMatchObject({ level: 'okay', time: '14:30', symptomEntryId: id });

    await repo.save(entry({ wellbeing: null }), id);
    expect(await wellbeing.inRange('2026-03-01', '2026-03-01')).toEqual([]);

    await repo.save(entry({ wellbeing: { level: 'bad' } }), id);
    await wellbeing.save({ date: '2026-03-01', time: '20:00', level: 'good', loggedAt: 3 });
    await repo.remove(id);
    logs = await wellbeing.inRange('2026-03-01', '2026-03-01');
    expect(logs).toMatchObject([{ level: 'good', source: 'quick' }]);
    expect(await repo.list()).toEqual([]);
    await db.closeAsync();
  });
});

/** Opens the upload gate for repository tests only; the app keeps the release gate. */
const TEST_ONLY_UPLOADS = { allowUploads: true };

describe('attachments', () => {
  it('refuses new files while the release gate is closed', async () => {
    const db = await setup();
    const e = await createExaminationRepository(db).save({ kind: 'ct', date: '2026-03-01', stoneIds: [] });
    const error = await createAttachmentRepository(db)
      .add('examination', e, { fileName: 'scan.pdf', mimeType: 'application/pdf', data: new Uint8Array([1]) })
      .catch((err: unknown) => err);
    expect(error).toBeInstanceOf(AttachmentRejectedError);
    expect((error as AttachmentRejectedError).reason).toBe('disabled');
    expect(await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM attachments', [])).toEqual({ n: 0 });
    await db.closeAsync();
  });

  it('validates files and deletes them with their record', async () => {
    const db = await setup();
    const repo = createAttachmentRepository(db, undefined, TEST_ONLY_UPLOADS);
    const exams = createExaminationRepository(db);
    const e = await exams.save({ kind: 'ct', date: '2026-03-01', stoneIds: [] });
    const bytes = new Uint8Array([37, 80, 68, 70, 1, 2, 3]);
    const id = await repo.add('examination', e, { fileName: 'scan.pdf', mimeType: 'application/pdf', data: bytes });
    expect(await repo.list('examination', e)).toMatchObject([{ id, fileName: 'scan.pdf', sizeBytes: 7 }]);
    expect(Array.from((await repo.read(id)) ?? [])).toEqual(Array.from(bytes));

    await expect(repo.add('examination', e, { fileName: 'a.exe', mimeType: 'application/x-msdownload', data: bytes })).rejects.toBeInstanceOf(
      AttachmentRejectedError,
    );
    await expect(repo.add('examination', e, { fileName: 'e.pdf', mimeType: 'application/pdf', data: new Uint8Array() })).rejects.toBeInstanceOf(
      AttachmentRejectedError,
    );

    await exams.remove(e);
    expect(await repo.read(id)).toBeNull();
    await db.closeAsync();
  });

  it('are encrypted at rest and removed with all personal data', async () => {
    const env = createTestMedicalEnv();
    try {
      const store = await openMedicalStore(env.deps);
      expect(store.mode).toBe('protected');
      const marker = new TextEncoder().encode('SYNTHETIC-ATTACHMENT-MARKER-0123456789');
      const e = await createExaminationRepository(store.db).save({ kind: 'ultrasound', date: '2026-03-01', conclusion: 'СИНТЕТИЧНИЙ ВИСНОВОК', stoneIds: [] });
      await createAttachmentRepository(store.db, undefined, TEST_ONLY_UPLOADS).add('examination', e, { fileName: 'scan.pdf', mimeType: 'application/pdf', data: marker });
      await createSymptomRepository(store.db).save({
        date: '2026-03-01',
        time: '10:00',
        loggedAt: 1,
        utcOffsetMin: 0,
        pain: 3,
        locations: [],
        symptoms: [],
        notes: 'СИНТЕТИЧНА НОТАТКА',
        wellbeing: { level: 'okay' },
      });
      await store.db.closeAsync();

      const file = readFileSync(env.filePath(MEDICAL_DATABASE_NAME));
      for (const text of ['SYNTHETIC-ATTACHMENT-MARKER', 'СИНТЕТИЧНИЙ ВИСНОВОК', 'СИНТЕТИЧНА НОТАТКА', 'stone_measurements']) {
        expect(file.includes(Buffer.from(text))).toBe(false);
      }

      const reopened = await openMedicalStore(env.deps);
      await destroyMedicalStore(env.deps, reopened);
      expect(env.header(MEDICAL_DATABASE_NAME)).toBeNull();
      expect(env.keys.key).toBeNull();
    } finally {
      env.cleanup();
    }
  });
});
