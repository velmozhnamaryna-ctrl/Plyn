/**
 * Values of a chosen portion, calculated from values per 100 g.
 *
 * Only an observation with a number per 100 g (a mass basis) is scaled; a
 * value «not detected» or «below the limit», or one without a 100 g basis,
 * stays as reported and is not turned into a number for the portion. The
 * portion is a mass in grams: a volume in ml is not converted, because that
 * needs the density of the drink.
 */
import type { NutrientObservation } from '@/types/food';

export const MAX_PORTION_G = 2000;

export type PortionError = 'invalid' | 'too-small' | 'too-large';

/** Parses «150», «150,5» or «150 г». Empty → undefined (no portion chosen). */
export function parsePortionGrams(text: string): {
  grams?: number;
  error?: PortionError;
} {
  const cleaned = text
    .trim()
    .replace(/\s*(г|g|гр)\.?$/i, '')
    .replace(',', '.');
  if (cleaned === '') return {};
  if (!/^\d+(\.\d+)?$/.test(cleaned)) return { error: 'invalid' };
  const grams = Number(cleaned);
  if (!(grams > 0)) return { error: 'too-small' };
  if (grams > MAX_PORTION_G) return { error: 'too-large' };
  return { grams };
}

/** The value for `grams` of the food, or null when the observation cannot be scaled. */
export function portionValue(o: NutrientObservation, grams: number): number | null {
  if (o.per100g === null || !(grams > 0)) return null;
  if (o.qualifier !== 'reported' && o.qualifier !== 'approximate') return null;
  return (o.per100g * grams) / 100;
}

/**
 * A calculated value rounded so it does not look more precise than it is:
 * whole numbers from 100, one decimal from 10, two decimals below.
 */
export function roundCalculated(value: number): number {
  if (value >= 100) return Math.round(value);
  if (value >= 10) return Math.round(value * 10) / 10;
  return Math.round(value * 100) / 100;
}
