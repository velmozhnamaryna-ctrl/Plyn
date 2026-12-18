/**
 * The publication gate of the food catalogue (FOOD_DATA_SPEC, rules 1 and 8).
 *
 * Only what passes every check reaches the public catalogue the app ships:
 * - the food: `publishable: true`, status `approved_for_publication`, matched
 *   to a source and not a dish that needs a recipe;
 * - each observation: status `approved_for_publication`, not marked
 *   `publishable: false`, from a source whose re-use rights are settled;
 * - each source: known licence and no open re-use review.
 *
 * Unapproved observations of an approved food are dropped (the food then
 * shows «no data», never a zero). The gate is applied again at runtime to the
 * bundled catalogue, so data added to the JSON without approval stays hidden.
 */
import type { Food, FoodCatalog, FoodSource, NutrientObservation } from '@/types/food';

export const APPROVED = 'approved_for_publication';

export type FoodRejection = 'not-publishable' | 'not-approved' | 'unmatched' | 'recipe-required' | 'no-approved-observations';

export type ObservationRejection = 'not-approved' | 'marked-unpublishable' | 'source-not-cleared';

export function sourceCleared(source: FoodSource | undefined): boolean {
  if (!source?.license) return false;
  // Any recorded re-use review that is not explicitly settled blocks the source.
  return source.reuseStatus === undefined || source.reuseStatus === 'cleared';
}

export function observationRejection(o: NutrientObservation, sources: ReadonlyMap<string, FoodSource>): ObservationRejection | null {
  if (o.publishable === false) return 'marked-unpublishable';
  if (o.reviewStatus !== APPROVED) return 'not-approved';
  if (!sourceCleared(sources.get(o.sourceId))) return 'source-not-cleared';
  return null;
}

export function foodRejection(food: Food, sources: ReadonlyMap<string, FoodSource>): FoodRejection | null {
  if (!food.publishable) return 'not-publishable';
  if (food.reviewStatus !== APPROVED) return 'not-approved';
  if (food.matchStatus === 'unmatched') return 'unmatched';
  if (food.recipeRequired) return 'recipe-required';
  if (!food.observations.some((o) => observationRejection(o, sources) === null)) return 'no-approved-observations';
  return null;
}

/** The part of a catalogue that may be shown to users. */
export function publicSubset(catalog: FoodCatalog): FoodCatalog {
  const sources = new Map(catalog.sources.map((s) => [s.id, s]));
  const foods = catalog.foods
    .filter((f) => foodRejection(f, sources) === null)
    .map((f) => ({
      ...f,
      observations: f.observations.filter((o) => observationRejection(o, sources) === null),
    }));
  const used = new Set(foods.flatMap((f) => [...f.observations.map((o) => o.sourceId), ...f.sourceRefs.map((r) => r.sourceId)]));
  return {
    kind: 'public',
    schemaVersion: catalog.schemaVersion,
    sources: catalog.sources.filter((s) => used.has(s.id) && sourceCleared(s)),
    foods,
  };
}

/** Why each food of a catalogue is (not) public — for the data team's checks. */
export function publicationReport(catalog: FoodCatalog): { foodId: string; rejection: FoodRejection | null }[] {
  const sources = new Map(catalog.sources.map((s) => [s.id, s]));
  return catalog.foods.map((f) => ({
    foodId: f.id,
    rejection: foodRejection(f, sources),
  }));
}
