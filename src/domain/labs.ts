/**
 * Laboratory results: values and units exactly as the laboratory wrote them.
 *
 * - No universal reference ranges: only the laboratory's own range, as text.
 * - No unit conversion: results with different units are never merged into
 *   one series (even "ммоль/л" and "mmol/L" stay apart — the app does not
 *   decide that they are the same).
 * - No interpretation: nothing is marked high, low, normal or abnormal.
 */
import type { LocalDate } from '@/types/care';
import type { LabCategory, LabIndicator, LabResult, LabValue, SpecimenType } from '@/types/health';

import { isLocalDate } from './localDate';

/**
 * Names only (no numbers): a convenience so the user does not have to type
 * common indicator names. The user picks the specimen and the unit.
 */
export const LAB_CATALOG: Record<LabCategory, readonly string[]> = {
  blood: ['creatinine', 'urea', 'uric-acid', 'calcium-total', 'calcium-ionized', 'phosphorus', 'potassium', 'sodium', 'magnesium', 'pth', 'vitamin-d', 'egfr'],
  'urine-general': ['ph', 'specific-gravity', 'protein', 'leukocytes', 'erythrocytes', 'bacteria', 'crystals', 'nitrites'],
  'urine-24h': ['volume', 'calcium', 'oxalate', 'uric-acid', 'citrate', 'sodium', 'magnesium', 'creatinine', 'phosphate', 'cystine'],
  'stone-analysis': ['composition', 'main-component'],
  other: [],
};

export const DEFAULT_SPECIMEN: Record<LabCategory, SpecimenType | undefined> = {
  blood: 'blood',
  'urine-general': 'urine-spot',
  'urine-24h': 'urine-24h',
  'stone-analysis': 'stone',
  other: undefined,
};

/** Unit suggestions as one-tap chips; any other unit can be typed. */
export const UNIT_SUGGESTIONS = ['ммоль/л', 'мкмоль/л', 'мг/дл', 'г/л', 'ммоль/добу', 'мг/добу', 'мл', '%', 'од. в п/з'] as const;

export const catalogKeyOf = (category: LabCategory, key: string) => `${category}/${key}`;

/**
 * Keeps the raw text; adds `number` only for a plain number ("5", "5,4",
 * "-1.2"). "<5", ">100", "5–7", "сліди", "негативно" stay text only.
 */
export function parseLabValue(text: string): LabValue | null {
  const raw = text.trim().replace(/\s+/g, ' ');
  if (raw === '' || raw.length > 60) return null;
  const numeric = raw.replace(',', '.');
  if (/^-?\d{1,7}(\.\d{1,6})?$/.test(numeric)) return { raw, number: Number(numeric) };
  return { raw };
}

/** Units are compared only after trivial normalisation (spaces and letter case). */
export function unitKey(unit: string | undefined): string {
  return (unit ?? '').trim().replace(/\s+/g, ' ').toLowerCase();
}

/** Methods are compared like units: only spaces and letter case are ignored. */
export const methodKey = unitKey;

export interface LabSeries {
  /** As first written (for display). Empty when no unit was given. */
  unit: string;
  /** As first written; empty when no method was given. */
  method: string;
  key: string;
  /** Oldest first; numeric values only. */
  points: { date: LocalDate; value: number; resultId: number }[];
}

/**
 * One chartable series per unit AND method (results of one indicator always
 * share the specimen type). Units are never converted; text values such as
 * «<5» are left out of charts.
 */
export function seriesByUnit(results: readonly LabResult[]): LabSeries[] {
  const map = new Map<string, LabSeries>();
  for (const r of sortResults(results).reverse()) {
    if (r.value.number === undefined || parseLabValue(r.value.raw)?.number === undefined) continue;
    const key = `${unitKey(r.unit)}\u0000${methodKey(r.method)}`;
    let series = map.get(key);
    if (!series) {
      series = { unit: r.unit?.trim() ?? '', method: r.method?.trim() ?? '', key, points: [] };
      map.set(key, series);
    }
    series.points.push({ date: r.date, value: r.value.number, resultId: r.id });
  }
  return [...map.values()];
}

/** Newest first. */
export function sortResults(results: readonly LabResult[]): LabResult[] {
  return [...results].sort((a, b) => (a.date === b.date ? b.id - a.id : a.date < b.date ? 1 : -1));
}

export const resultsOf = (indicatorId: number, all: readonly LabResult[]) =>
  sortResults(all.filter((r) => r.indicatorId === indicatorId));

export type LabResultValidationError = 'bad-date' | 'future-date' | 'value-required' | 'value-too-long';

export function validateLabResult(input: { date: string; valueText: string }, today: LocalDate): LabResultValidationError[] {
  const errors: LabResultValidationError[] = [];
  if (!isLocalDate(input.date)) errors.push('bad-date');
  else if (input.date > today) errors.push('future-date');
  if (input.valueText.trim() === '') errors.push('value-required');
  else if (!parseLabValue(input.valueText)) errors.push('value-too-long');
  return errors;
}

export type LabIndicatorValidationError = 'name-required' | 'duplicate';

export function validateIndicator(
  input: { name: string; category: LabCategory; specimen?: SpecimenType },
  existing: readonly LabIndicator[],
  ownId?: number,
): LabIndicatorValidationError[] {
  const name = input.name.trim();
  if (name === '') return ['name-required'];
  const same = existing.some(
    (i) =>
      i.id !== ownId &&
      i.name.trim().toLowerCase() === name.toLowerCase() &&
      i.category === input.category &&
      i.specimen === input.specimen,
  );
  return same ? ['duplicate'] : [];
}
