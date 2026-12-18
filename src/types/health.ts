/**
 * «Моє здоров’я»: the user's own medical history. Everything here is what the
 * user entered from their documents; the app never derives clinical facts
 * (growth, passage, diagnosis) from it. `undefined` always means "not
 * specified", never a default.
 */
import type { LocalDate, LocalTime } from './care';
import type { StoneType } from './profile';

/* ── Stones ─────────────────────────────────────────────────────────────── */

/** The patient's side (not the side of a picture). */
export const BODY_SIDES = ['right', 'left'] as const;
export type BodySide = (typeof BODY_SIDES)[number];

export const STONE_SITES = ['kidney', 'ureter', 'bladder', 'urethra', 'other'] as const;
export type StoneSite = (typeof STONE_SITES)[number];

export const KIDNEY_ZONES = ['upper-calyx', 'middle-calyx', 'lower-calyx', 'pelvis', 'pelviureteric-junction'] as const;
export type KidneyZone = (typeof KIDNEY_ZONES)[number];

export const URETER_ZONES = ['upper', 'middle', 'lower', 'ureterovesical-junction'] as const;
export type UreterZone = (typeof URETER_ZONES)[number];

export type StoneZone = KidneyZone | UreterZone;

/** Sites that have a left and a right one. */
export const SIDED_SITES: readonly StoneSite[] = ['kidney', 'ureter'];

export interface StoneLocation {
  side?: BodySide;
  site?: StoneSite;
  /** Only for the kidney and the ureter; must belong to the site. */
  zone?: StoneZone;
  /** Free text, e.g. as written in the report. */
  note?: string;
}

export const STONE_STATUSES = ['detected', 'passed', 'removed', 'not-detected', 'unknown'] as const;
export type StoneStatus = (typeof STONE_STATUSES)[number];

export const IMAGING_METHODS = ['ultrasound', 'ct', 'xray', 'mri', 'endoscopy', 'other'] as const;
export type ImagingMethod = (typeof IMAGING_METHODS)[number];

export const COMPOSITION_SOURCES = ['stone-analysis', 'doctor', 'other'] as const;
export type CompositionSource = (typeof COMPOSITION_SOURCES)[number];

export interface StoneCompositionRecord {
  types: StoneType[];
  /** «Невідомо» — mutually exclusive with `types`. */
  unknown: boolean;
  source?: CompositionSource;
  sourceNote?: string;
}

export interface Stone {
  id: number;
  /** Optional name the user gives, e.g. «Камінь 1». */
  label?: string;
  detectedOn?: LocalDate;
  location: StoneLocation;
  composition: StoneCompositionRecord;
  status: StoneStatus;
  statusDate?: LocalDate;
  notes?: string;
  updatedAt: number;
}

export type StoneInput = Omit<Stone, 'id' | 'updatedAt'>;

/** How sure the user is that a measurement belongs to the stone. */
export const LINK_CERTAINTIES = ['confirmed', 'probable'] as const;
export type LinkCertainty = (typeof LINK_CERTAINTIES)[number];

export const MAX_DIMENSIONS = 3;

export interface StoneMeasurement {
  id: number;
  date: LocalDate;
  method?: ImagingMethod;
  /** 1–3 sizes in millimetres, as written in the report. */
  dimensionsMm: number[];
  /** Where the report placed it (may differ from the stone card). */
  location: StoneLocation;
  /** Set only after the user confirmed the link. */
  stoneId?: number;
  linkCertainty?: LinkCertainty;
  examinationId?: number;
  note?: string;
}

export type StoneMeasurementInput = Omit<StoneMeasurement, 'id'>;

/* ── Examinations ───────────────────────────────────────────────────────── */

export const EXAMINATION_KINDS = ['ultrasound', 'ct', 'xray', 'mri', 'other'] as const;
export type ExaminationKind = (typeof EXAMINATION_KINDS)[number];

export interface Examination {
  id: number;
  kind: ExaminationKind;
  /** E.g. «Оглядова урографія» for `other`. */
  kindNote?: string;
  date: LocalDate;
  facility?: string;
  /** The conclusion as written in the report. */
  conclusion?: string;
  doctorRecommendations?: string;
  notes?: string;
  stoneIds: number[];
  /** The planned appointment this record came from, if any. */
  appointmentId?: number;
}

export type ExaminationInput = Omit<Examination, 'id'>;

/* ── Attachments ────────────────────────────────────────────────────────── */

export const ATTACHMENT_OWNERS = ['examination', 'lab-result', 'procedure'] as const;
export type AttachmentOwner = (typeof ATTACHMENT_OWNERS)[number];

export const ATTACHMENT_MIME_TYPES = ['application/pdf', 'image/jpeg', 'image/png', 'image/heic'] as const;
export type AttachmentMimeType = (typeof ATTACHMENT_MIME_TYPES)[number];

/** 10 MiB per file: the file lives inside the encrypted database. */
export const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024;

export interface AttachmentMeta {
  id: number;
  owner: AttachmentOwner;
  ownerId: number;
  fileName: string;
  mimeType: AttachmentMimeType;
  sizeBytes: number;
  addedAt: number;
}

/* ── Laboratory results ─────────────────────────────────────────────────── */

export const LAB_CATEGORIES = ['blood', 'urine-general', 'urine-24h', 'stone-analysis', 'other'] as const;
export type LabCategory = (typeof LAB_CATEGORIES)[number];

export const SPECIMEN_TYPES = ['blood', 'serum', 'plasma', 'urine-spot', 'urine-24h', 'stone', 'other'] as const;
export type SpecimenType = (typeof SPECIMEN_TYPES)[number];

export interface LabIndicator {
  id: number;
  name: string;
  category: LabCategory;
  specimen?: SpecimenType;
  /** Key of a catalogue name (see domain/labs), absent for the user's own. */
  catalogKey?: string;
}

export type LabIndicatorInput = Omit<LabIndicator, 'id'>;

/**
 * The value exactly as on the form. `number` is set only for a plain number
 * ("5,4"), never for "<5", "сліди" or "негативно".
 */
export interface LabValue {
  raw: string;
  number?: number;
}

export interface LabResult {
  id: number;
  indicatorId: number;
  date: LocalDate;
  value: LabValue;
  /** As written by the laboratory; never converted. */
  unit?: string;
  /** The laboratory's own reference range, as printed. */
  referenceRange?: string;
  /** Measurement method as on the form (e.g. «ферментативний»); charted separately. */
  method?: string;
  laboratory?: string;
  doctorComment?: string;
  notes?: string;
}

export type LabResultInput = Omit<LabResult, 'id'>;

/* ── Symptom diary ──────────────────────────────────────────────────────── */

export const PAIN_LOCATIONS = [
  'right-flank',
  'left-flank',
  'right-abdomen',
  'left-abdomen',
  'lower-abdomen',
  'right-groin',
  'left-groin',
  'genitals',
  'other',
] as const;
export type PainLocation = (typeof PAIN_LOCATIONS)[number];

export const SYMPTOM_DURATIONS = ['lt-30m', '30-60m', '1-3h', '3-6h', 'gt-6h', 'ongoing'] as const;
export type SymptomDuration = (typeof SYMPTOM_DURATIONS)[number];

export const ACCOMPANYING_SYMPTOMS = [
  'nausea',
  'vomiting',
  'fever',
  'chills',
  'blood-in-urine',
  'frequent-urination',
  'painful-urination',
  'urgency',
  'cloudy-urine',
  'other',
] as const;
export type AccompanyingSymptom = (typeof ACCOMPANYING_SYMPTOMS)[number];

export const PAIN_MIN = 0;
export const PAIN_MAX = 10;

export interface SymptomEntry {
  id: number;
  date: LocalDate;
  time: LocalTime;
  loggedAt: number;
  utcOffsetMin: number;
  /** 0–10; `undefined` = not specified (0 means "no pain"). */
  pain?: number;
  locations: PainLocation[];
  locationNote?: string;
  duration?: SymptomDuration;
  symptoms: AccompanyingSymptom[];
  symptomsNote?: string;
  notes?: string;
}

export type SymptomEntryInput = Omit<SymptomEntry, 'id' | 'loggedAt' | 'utcOffsetMin'>;

/* ── Procedures ─────────────────────────────────────────────────────────── */

export const PROCEDURE_KINDS = ['lithotripsy', 'surgery', 'stenting', 'other'] as const;
export type ProcedureKind = (typeof PROCEDURE_KINDS)[number];

export interface Procedure {
  id: number;
  date: LocalDate;
  kind: ProcedureKind;
  /** E.g. «ДУХЛ», «уретероскопія», «видалення стента». */
  kindNote?: string;
  side?: BodySide;
  facility?: string;
  result?: string;
  doctorRecommendations?: string;
  notes?: string;
  stoneIds: number[];
}

export type ProcedureInput = Omit<Procedure, 'id'>;
