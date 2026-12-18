/**
 * @jest-environment node
 */
import { createTestDatabase } from '../../../test/nodeSqliteExecutor';
import { migrate } from '../db/migrate';
import { createProfileRepository } from '../repositories/profileRepository';
import { medicalMigrations } from '../secure/migrations';
import { emptyProfile, type MedicalProfile } from '@/types/profile';

async function setup() {
  const db = createTestDatabase();
  await migrate(db, medicalMigrations);
  return { db, repo: createProfileRepository(db, () => new Date('2026-12-17T10:00:00Z')) };
}

const full: MedicalProfile = {
  visitReason: 'recurrent',
  personal: { name: 'Оля', age: { kind: 'birthYear', value: 1988 }, heightCm: 168, weightKg: 61.5 },
  history: {
    firstEpisodeYear: 2019,
    recurrence: 'several',
    currentStatus: 'past-not-detected',
    composition: {
      types: ['calcium-oxalate', 'urate'],
      unknown: false,
      confirmation: 'lab',
      source: 'Аналіз каменю',
      determinedOn: '03.2024',
    },
  },
  context: {
    comorbidities: 'Гіпертонія',
    restrictions: 'Алергія на горіхи',
    doctorRecommendations: 'Контроль через 6 місяців',
    fluidTargetMl: 2500,
  },
  preferences: {
    goals: ['hydration', 'records'],
  },
};

describe('profileRepository', () => {
  it('starts empty: no answers and nothing preselected', async () => {
    const { db, repo } = await setup();
    const profile = await repo.get();
    expect(profile).toEqual(emptyProfile());
    expect(profile.visitReason).toBeUndefined();
    expect(profile.history.currentStatus).toBeUndefined();
    expect(profile.history.composition).toEqual({ types: [], unknown: false });
    expect(profile.preferences.goals).toEqual([]);
    await db.closeAsync();
  });

  it('round-trips a full profile', async () => {
    const { db, repo } = await setup();
    await repo.save(full);
    expect(await repo.get()).toEqual(full);
    await db.closeAsync();
  });

  it('clears fields when they are removed', async () => {
    const { db, repo } = await setup();
    await repo.save(full);
    await repo.save(emptyProfile());
    expect(await repo.get()).toEqual(emptyProfile());
    await db.closeAsync();
  });

  it('keeps «Не знаю» exclusive even with inconsistent rows', async () => {
    const { db, repo } = await setup();
    await repo.save(full);
    db.raw.exec("UPDATE profile SET composition_unknown = 1");
    const profile = await repo.get();
    expect(profile.history.composition.types).toEqual([]);
    expect(profile.history.composition.unknown).toBe(true);
    expect(profile.history.composition.confirmation).toBeUndefined();
    await db.closeAsync();
  });

  it('does not store types when «Не знаю» is set', async () => {
    const { db, repo } = await setup();
    const profile = emptyProfile();
    profile.history.composition = { types: ['urate'], unknown: true };
    await repo.save(profile);
    expect(db.raw.prepare('SELECT count(*) AS n FROM profile_stone_types').get()).toEqual({ n: 0 });
    await db.closeAsync();
  });

  it('ignores unknown enum values from the database', async () => {
    const { db, repo } = await setup();
    await repo.save(full);
    db.raw.exec("UPDATE profile SET visit_reason = 'weird', current_status = 'x'");
    db.raw.exec("INSERT INTO profile_stone_types VALUES ('kryptonite')");
    const profile = await repo.get();
    expect(profile.visitReason).toBeUndefined();
    expect(profile.history.currentStatus).toBeUndefined();
    expect(profile.history.composition.types).toEqual(['calcium-oxalate', 'urate']);
    await db.closeAsync();
  });

  it('stores, reads and clears the onboarding step', async () => {
    const { db, repo } = await setup();
    expect(await repo.getOnboardingStep()).toBeUndefined();
    await repo.setOnboardingStep('composition');
    await repo.setOnboardingStep('goals');
    expect(await repo.getOnboardingStep()).toBe('goals');
    await repo.clearOnboardingStep();
    expect(await repo.getOnboardingStep()).toBeUndefined();
    await db.closeAsync();
  });
});
