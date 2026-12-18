import type { SqlExecutor, SqlValue } from '@/data/db/executor';
import {
  COMPOSITION_CONFIRMATIONS,
  CURRENT_STONE_STATUSES,
  HELP_GOALS,
  ONBOARDING_STEPS,
  RECURRENCE_OPTIONS,
  STONE_TYPES,
  VISIT_REASONS,
  emptyProfile,
  isOneOf,
  type MedicalProfile,
  type OnboardingStep,
} from '@/types/profile';

interface ProfileRow {
  visit_reason: string | null;
  name: string | null;
  age_kind: string | null;
  age_value: number | null;
  height_cm: number | null;
  weight_kg: number | null;
  first_episode_year: number | null;
  recurrence: string | null;
  current_status: string | null;
  composition_unknown: number;
  composition_confirmation: string | null;
  composition_source: string | null;
  composition_determined_on: string | null;
  comorbidities: string | null;
  restrictions: string | null;
  doctor_recommendations: string | null;
  fluid_target_ml: number | null;
}

export interface ProfileRepository {
  get(): Promise<MedicalProfile>;
  save(profile: MedicalProfile): Promise<void>;
  getOnboardingStep(): Promise<OnboardingStep | undefined>;
  setOnboardingStep(step: OnboardingStep): Promise<void>;
  clearOnboardingStep(): Promise<void>;
}

const opt = <T,>(value: T | null): T | undefined => (value === null ? undefined : value);
const optEnum = <T extends string>(values: readonly T[], value: string | null): T | undefined =>
  isOneOf(values, value) ? value : undefined;
const nullable = (value: string | number | undefined): SqlValue => (value === undefined ? null : value);

function rowToProfile(row: ProfileRow | null, stoneTypes: string[], goals: string[]): MedicalProfile {
  const profile = emptyProfile();
  profile.history.composition.types = STONE_TYPES.filter((t) => stoneTypes.includes(t));
  profile.preferences.goals = HELP_GOALS.filter((g) => goals.includes(g));
  if (!row) return profile;

  profile.visitReason = optEnum(VISIT_REASONS, row.visit_reason);
  profile.personal = {
    name: opt(row.name),
    age:
      (row.age_kind === 'age' || row.age_kind === 'birthYear') && row.age_value !== null
        ? { kind: row.age_kind, value: row.age_value }
        : undefined,
    heightCm: opt(row.height_cm),
    weightKg: opt(row.weight_kg),
  };
  const unknown = row.composition_unknown === 1;
  profile.history = {
    firstEpisodeYear: opt(row.first_episode_year),
    recurrence: optEnum(RECURRENCE_OPTIONS, row.recurrence),
    currentStatus: optEnum(CURRENT_STONE_STATUSES, row.current_status),
    composition: {
      // "Не знаю" wins over stray types, keeping the exclusivity invariant.
      types: unknown ? [] : profile.history.composition.types,
      unknown,
      confirmation: unknown ? undefined : optEnum(COMPOSITION_CONFIRMATIONS, row.composition_confirmation),
      source: opt(row.composition_source),
      determinedOn: opt(row.composition_determined_on),
    },
  };
  profile.context = {
    comorbidities: opt(row.comorbidities),
    restrictions: opt(row.restrictions),
    doctorRecommendations: opt(row.doctor_recommendations),
    fluidTargetMl: opt(row.fluid_target_ml),
  };
  return profile;
}

export function createProfileRepository(db: SqlExecutor, now: () => Date = () => new Date()): ProfileRepository {
  return {
    async get() {
      const row = await db.getFirstAsync<ProfileRow>('SELECT * FROM profile WHERE id = 1', []);
      const stones = await db.getAllAsync<{ stone_type: string }>('SELECT stone_type FROM profile_stone_types', []);
      const goals = await db.getAllAsync<{ goal: string }>('SELECT goal FROM profile_goals', []);
      return rowToProfile(
        row,
        stones.map((r) => r.stone_type),
        goals.map((r) => r.goal),
      );
    },

    async save(profile) {
      const { personal, history, context, preferences } = profile;
      const { composition } = history;
      await db.withTransactionAsync(async () => {
        await db.runAsync(
          `INSERT OR REPLACE INTO profile (
            id, visit_reason, name, age_kind, age_value, height_cm, weight_kg,
            first_episode_year, recurrence, current_status,
            composition_unknown, composition_confirmation, composition_source, composition_determined_on,
            comorbidities, restrictions, doctor_recommendations, fluid_target_ml, updated_at
          ) VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            nullable(profile.visitReason),
            nullable(personal.name),
            nullable(personal.age?.kind),
            nullable(personal.age?.value),
            nullable(personal.heightCm),
            nullable(personal.weightKg),
            nullable(history.firstEpisodeYear),
            nullable(history.recurrence),
            nullable(history.currentStatus),
            composition.unknown ? 1 : 0,
            nullable(composition.unknown ? undefined : composition.confirmation),
            nullable(composition.source),
            nullable(composition.determinedOn),
            nullable(context.comorbidities),
            nullable(context.restrictions),
            nullable(context.doctorRecommendations),
            nullable(context.fluidTargetMl),
            now().toISOString(),
          ],
        );
        await db.runAsync('DELETE FROM profile_stone_types', []);
        if (!composition.unknown) {
          for (const type of new Set(composition.types)) {
            await db.runAsync('INSERT INTO profile_stone_types (stone_type) VALUES (?)', [type]);
          }
        }
        await db.runAsync('DELETE FROM profile_goals', []);
        for (const goal of new Set(preferences.goals)) {
          await db.runAsync('INSERT INTO profile_goals (goal) VALUES (?)', [goal]);
        }
      });
    },

    async getOnboardingStep() {
      const row = await db.getFirstAsync<{ step: string }>('SELECT step FROM onboarding_progress WHERE id = 1', []);
      return optEnum(ONBOARDING_STEPS, row?.step ?? null);
    },

    async setOnboardingStep(step) {
      await db.runAsync(
        `INSERT INTO onboarding_progress (id, step, updated_at) VALUES (1, ?, ?)
         ON CONFLICT(id) DO UPDATE SET step = excluded.step, updated_at = excluded.updated_at`,
        [step, now().toISOString()],
      );
    },

    async clearOnboardingStep() {
      await db.runAsync('DELETE FROM onboarding_progress', []);
    },
  };
}
