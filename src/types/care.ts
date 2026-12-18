/**
 * Daily care data: fluid, medications, wellbeing, appointments, reminders and
 * home screen preferences. All of it is medical data and lives only in the
 * medical store (encrypted, or in memory in demo mode).
 *
 * Dates and times are stored as the user saw them on the wall clock
 * ("local date" `YYYY-MM-DD`, "local time" `HH:MM`), together with the UTC
 * instant and the UTC offset at that moment. Days are grouped by the local
 * date, so a time zone change or a DST switch never moves a record to
 * another day.
 */

/** `YYYY-MM-DD` in the user's calendar. */
export type LocalDate = string;
/** `HH:MM`, 24-hour clock. */
export type LocalTime = string;

/* ── Fluid ──────────────────────────────────────────────────────────────── */

export const BUILT_IN_BEVERAGES = ['water', 'tea', 'coffee', 'juice', 'milk', 'mineral-water', 'other'] as const;
export type BuiltInBeverage = (typeof BUILT_IN_BEVERAGES)[number];

export interface BeverageType {
  id: string;
  /** Shown for custom beverages; built-in ones are translated by id. */
  name?: string;
  builtIn: boolean;
  sortOrder: number;
}

export interface WaterLog {
  id: number;
  /** 0 only for the explicit "no fluid this day" mark. */
  volumeMl: number;
  /** `null` for the "no fluid this day" mark. */
  beverageId: string | null;
  date: LocalDate;
  time: LocalTime;
  /** UTC instant, ms. */
  loggedAt: number;
  /** Minutes east of UTC at `loggedAt` (Kyiv summer: 180). */
  utcOffsetMin: number;
}

export interface WaterLogInput {
  volumeMl: number;
  beverageId: string | null;
  date: LocalDate;
  time: LocalTime;
}

/* ── Medications ────────────────────────────────────────────────────────── */

export const DOSE_UNITS = ['mg', 'g', 'mcg', 'ml', 'drops', 'tablet', 'capsule', 'sachet', 'iu', 'other'] as const;
export type DoseUnit = (typeof DOSE_UNITS)[number];

export const MEDICATION_FORMS = [
  'tablet',
  'capsule',
  'solution',
  'powder',
  'drops',
  'injection',
  'suppository',
  'other',
] as const;
export type MedicationForm = (typeof MEDICATION_FORMS)[number];

/** Weekday 1 = Monday … 7 = Sunday. */
export type Weekday = 1 | 2 | 3 | 4 | 5 | 6 | 7;

export type MedicationFrequency =
  | { kind: 'daily' }
  | { kind: 'interval'; days: number }
  | { kind: 'weekdays'; days: Weekday[] };

export interface Medication {
  id: number;
  name: string;
  /** As written by the doctor ("1", "½", "500"). Never calculated by the app. */
  doseAmount?: string;
  doseUnit?: DoseUnit;
  form?: MedicationForm;
  frequency: MedicationFrequency;
  /** Times of intake, sorted. Empty means "no fixed time". */
  times: LocalTime[];
  startDate: LocalDate;
  endDate?: LocalDate;
  doctorInstructions?: string;
  notes?: string;
  remindersEnabled: boolean;
}

export type MedicationInput = Omit<Medication, 'id'>;

/** What the user recorded. "Planned" and "not marked" are derived, never stored. */
export const RECORDED_DOSE_STATUSES = ['taken', 'skipped'] as const;
export type RecordedDoseStatus = (typeof RECORDED_DOSE_STATUSES)[number];
export type DoseStatus = 'planned' | 'taken' | 'skipped' | 'unmarked';

export interface MedicationLog {
  medicationId: number;
  date: LocalDate;
  /** Scheduled time this entry belongs to. */
  time: LocalTime;
  status: RecordedDoseStatus;
  recordedAt: number;
}

/* ── Wellbeing ──────────────────────────────────────────────────────────── */

export const WELLBEING_LEVELS = ['good', 'okay', 'discomfort', 'bad'] as const;
export type WellbeingLevel = (typeof WELLBEING_LEVELS)[number];

/**
 * A quick wellbeing note. `source` and `symptomEntryId` prepare the link with
 * the detailed symptom diary of «Моє здоров’я» (a later stage).
 */
export interface WellbeingLog {
  id: number;
  date: LocalDate;
  time: LocalTime;
  loggedAt: number;
  level: WellbeingLevel;
  note?: string;
  source: 'quick' | 'diary';
  symptomEntryId?: number;
}

export type WellbeingInput = Pick<WellbeingLog, 'date' | 'time' | 'level' | 'note'>;

/* ── Appointments ───────────────────────────────────────────────────────── */

export const APPOINTMENT_KINDS = ['ultrasound', 'ct', 'lab', 'consultation', 'other'] as const;
export type AppointmentKind = (typeof APPOINTMENT_KINDS)[number];

/** Minutes before the event; `null` means no reminder. */
export const APPOINTMENT_REMINDER_OFFSETS = [null, 60, 180, 1440, 2880] as const;
export type AppointmentReminderOffset = (typeof APPOINTMENT_REMINDER_OFFSETS)[number];

export interface Appointment {
  id: number;
  kind: AppointmentKind;
  /** Optional own title, e.g. doctor's name. */
  title?: string;
  date: LocalDate;
  time?: LocalTime;
  location?: string;
  notes?: string;
  reminderOffsetMin: AppointmentReminderOffset;
}

export type AppointmentInput = Omit<Appointment, 'id'>;

/* ── Reminders ──────────────────────────────────────────────────────────── */

export interface ReminderSettings {
  hydration: { enabled: boolean; start: LocalTime; end: LocalTime; intervalMin: number };
  medications: { enabled: boolean };
  appointments: { enabled: boolean };
  /** Hydration reminders are not sent during quiet hours. */
  quietHours: { enabled: boolean; start: LocalTime; end: LocalTime };
  /** Off by default: notifications do not name medicines or examinations. */
  showDetails: boolean;
}

export const HYDRATION_INTERVALS = [60, 90, 120, 180, 240] as const;

export function defaultReminderSettings(): ReminderSettings {
  return {
    hydration: { enabled: false, start: '09:00', end: '21:00', intervalMin: 120 },
    medications: { enabled: false },
    appointments: { enabled: false },
    quietHours: { enabled: true, start: '22:00', end: '08:00' },
    showDetails: false,
  };
}

/* ── Home screen ────────────────────────────────────────────────────────── */

export const HOME_CARD_IDS = [
  'doctor-recommendations',
  'hydration',
  'medications',
  'wellbeing',
  'appointments',
  'reminders',
  'complete-profile',
  'nutrition',
  'stone-topics',
  'learning',
] as const;
export type HomeCardId = (typeof HOME_CARD_IDS)[number];

export const DEFAULT_QUICK_VOLUMES = [150, 250, 500] as const;

export interface DashboardPreferences {
  /** User's own order; cards missing from it follow in the default order. */
  cardOrder?: HomeCardId[];
  /** Explicit show/hide choices; others follow personalization. */
  cardVisibility: Partial<Record<HomeCardId, boolean>>;
  quickVolumes: number[];
  defaultBeverage: string;
}

export function defaultDashboardPreferences(): DashboardPreferences {
  return { cardVisibility: {}, quickVolumes: [...DEFAULT_QUICK_VOLUMES], defaultBeverage: 'water' };
}
