/**
 * Stones and their measurements: input checks and plain data helpers.
 * Nothing here compares sizes or concludes growth, passage or disappearance.
 */
import {
  KIDNEY_ZONES,
  MAX_DIMENSIONS,
  SIDED_SITES,
  URETER_ZONES,
  type Stone,
  type StoneInput,
  type StoneLocation,
  type StoneMeasurement,
  type StoneMeasurementInput,
  type StoneSite,
  type StoneZone,
} from '@/types/health';
import type { LocalDate } from '@/types/care';

import { isLocalDate } from './localDate';

/** Plausible input range to catch typos (e.g. 60 instead of 6,0); not a medical limit. */
export const DIMENSION_LIMITS = { min: 0.1, max: 150 } as const;

export function zonesFor(site: StoneSite | undefined): readonly StoneZone[] {
  if (site === 'kidney') return KIDNEY_ZONES;
  if (site === 'ureter') return URETER_ZONES;
  return [];
}

export const isSidedSite = (site: StoneSite | undefined) => site !== undefined && SIDED_SITES.includes(site);

/** Drops fields that do not apply to the site (a side for the bladder, a ureter zone for a kidney). */
export function normalizeLocation(location: StoneLocation): StoneLocation {
  const { site } = location;
  const result: StoneLocation = { site };
  if (location.note) result.note = location.note;
  if (isSidedSite(site) && location.side) result.side = location.side;
  if (location.zone && zonesFor(site).includes(location.zone)) result.zone = location.zone;
  if (site === undefined && location.side) result.side = location.side;
  return result;
}

/**
 * Parses one size in millimetres: "6", "6,5", "6.5". Returns `null` for
 * anything else (including "<5" — such a value stays in the notes).
 */
export function parseMillimetres(text: string): number | null {
  const trimmed = text.trim().replace(',', '.');
  if (!/^\d{1,3}(\.\d{1,2})?$/.test(trimmed)) return null;
  const value = Number(trimmed);
  return value >= DIMENSION_LIMITS.min && value <= DIMENSION_LIMITS.max ? value : null;
}

export type DimensionsError = 'dimension-required' | 'bad-dimension';

/** Up to three inputs; empty ones are skipped, at least one is required. */
export function parseDimensions(inputs: readonly string[]): { value: number[] } | { error: DimensionsError } {
  const filled = inputs.slice(0, MAX_DIMENSIONS).filter((t) => t.trim() !== '');
  if (filled.length === 0) return { error: 'dimension-required' };
  const values = filled.map(parseMillimetres);
  if (values.some((v) => v === null)) return { error: 'bad-dimension' };
  return { value: values as number[] };
}

export type StoneValidationError = 'bad-detected-date' | 'future-detected-date' | 'bad-status-date' | 'composition-conflict';

export function validateStone(input: StoneInput, today: LocalDate): StoneValidationError[] {
  const errors: StoneValidationError[] = [];
  if (input.detectedOn !== undefined) {
    if (!isLocalDate(input.detectedOn)) errors.push('bad-detected-date');
    else if (input.detectedOn > today) errors.push('future-detected-date');
  }
  if (input.statusDate !== undefined && (!isLocalDate(input.statusDate) || input.statusDate > today)) {
    errors.push('bad-status-date');
  }
  if (input.composition.unknown && input.composition.types.length > 0) errors.push('composition-conflict');
  return errors;
}

export type MeasurementValidationError = 'bad-date' | 'future-date' | 'no-dimensions' | 'bad-dimension' | 'certainty-without-stone';

export function validateMeasurement(input: StoneMeasurementInput, today: LocalDate): MeasurementValidationError[] {
  const errors: MeasurementValidationError[] = [];
  if (!isLocalDate(input.date)) errors.push('bad-date');
  else if (input.date > today) errors.push('future-date');
  if (input.dimensionsMm.length === 0) errors.push('no-dimensions');
  if (
    input.dimensionsMm.length > MAX_DIMENSIONS ||
    input.dimensionsMm.some((d) => !(d >= DIMENSION_LIMITS.min && d <= DIMENSION_LIMITS.max))
  ) {
    errors.push('bad-dimension');
  }
  if ((input.stoneId === undefined) !== (input.linkCertainty === undefined)) errors.push('certainty-without-stone');
  return errors;
}

/** Newest first; for one stone, its own history. */
export function measurementsOf(stoneId: number, all: readonly StoneMeasurement[]): StoneMeasurement[] {
  return sortMeasurements(all.filter((m) => m.stoneId === stoneId));
}

export function sortMeasurements(list: readonly StoneMeasurement[]): StoneMeasurement[] {
  return [...list].sort((a, b) => (a.date === b.date ? b.id - a.id : a.date < b.date ? 1 : -1));
}

/** The latest entered measurement — "last entered", never "current size". */
export function latestMeasurement(stoneId: number, all: readonly StoneMeasurement[]): StoneMeasurement | undefined {
  return measurementsOf(stoneId, all)[0];
}

/** Stones that may be on the body now, as far as the records say. */
export const isActiveStatus = (status: Stone['status']) => status === 'detected' || status === 'unknown';

/**
 * Candidates for linking a measurement, in a neutral order: same recorded
 * site and side first (only as a convenience), then the rest. The list is a
 * suggestion to choose from; nothing is linked without the user.
 */
export function linkCandidates(measurement: Pick<StoneMeasurement, 'location'>, stones: readonly Stone[]): Stone[] {
  const score = (s: Stone) =>
    (s.location.site !== undefined && s.location.site === measurement.location.site ? 2 : 0) +
    (s.location.side !== undefined && s.location.side === measurement.location.side ? 1 : 0);
  return [...stones].sort((a, b) => score(b) - score(a) || a.id - b.id);
}
