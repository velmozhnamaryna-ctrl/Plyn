/**
 * Typed model of the user's medical profile. Every field is optional:
 * `undefined` means "not answered / skipped", never a default diagnosis.
 */

export const VISIT_REASONS = [
  'recently-diagnosed',
  'recurrent',
  'after-procedure',
  'prevention',
  'curious',
] as const;
export type VisitReason = (typeof VISIT_REASONS)[number];

export const STONE_TYPES = [
  'calcium-oxalate',
  'urate',
  'calcium-phosphate',
  'struvite',
  'cystine',
  'other',
] as const;
export type StoneType = (typeof STONE_TYPES)[number];

/** Whether the composition was confirmed by a laboratory stone analysis. */
export const COMPOSITION_CONFIRMATIONS = ['lab', 'not-lab', 'unsure'] as const;
export type CompositionConfirmation = (typeof COMPOSITION_CONFIRMATIONS)[number];

export interface StoneComposition {
  /** Selected stone types. Empty when nothing was chosen or "Не знаю" is set. */
  types: StoneType[];
  /** "Не знаю" — mutually exclusive with `types`. */
  unknown: boolean;
  confirmation?: CompositionConfirmation;
  /** Free text: where the composition comes from (lab name, doctor's report…). */
  source?: string;
  /** "РРРР" or "ММ.РРРР". */
  determinedOn?: string;
}

export const CURRENT_STONE_STATUSES = ['confirmed-present', 'past-not-detected', 'unknown'] as const;
export type CurrentStoneStatus = (typeof CURRENT_STONE_STATUSES)[number];

export const RECURRENCE_OPTIONS = ['none', 'once', 'several', 'unknown'] as const;
export type Recurrence = (typeof RECURRENCE_OPTIONS)[number];

export const HELP_GOALS = [
  'hydration',
  'nutrition',
  'records',
  'medications',
  'symptoms',
  'learning',
] as const;
export type HelpGoal = (typeof HELP_GOALS)[number];

export type AgeInfo = { kind: 'age'; value: number } | { kind: 'birthYear'; value: number };

export interface PersonalInfo {
  name?: string;
  age?: AgeInfo;
  heightCm?: number;
  weightKg?: number;
}

export interface StoneHistory {
  firstEpisodeYear?: number;
  recurrence?: Recurrence;
  currentStatus?: CurrentStoneStatus;
  composition: StoneComposition;
}

export interface MedicalContext {
  comorbidities?: string;
  restrictions?: string;
  doctorRecommendations?: string;
  /** Daily fluid target in ml agreed with a doctor. Never computed by the app. */
  fluidTargetMl?: number;
}

/** Home screen layout and reminders live in their own tables (see `types/care.ts`). */
export interface ProfilePreferences {
  goals: HelpGoal[];
}

export interface MedicalProfile {
  visitReason?: VisitReason;
  personal: PersonalInfo;
  history: StoneHistory;
  context: MedicalContext;
  preferences: ProfilePreferences;
}

export function emptyProfile(): MedicalProfile {
  return {
    personal: {},
    history: { composition: { types: [], unknown: false } },
    context: {},
    preferences: { goals: [] },
  };
}

/** Onboarding screens in order. */
export const ONBOARDING_STEPS = [
  'welcome',
  'reason',
  'composition',
  'current-status',
  'goals',
  'done',
] as const;
export type OnboardingStep = (typeof ONBOARDING_STEPS)[number];

export function isOneOf<T extends string>(values: readonly T[], value: unknown): value is T {
  return typeof value === 'string' && (values as readonly string[]).includes(value);
}
