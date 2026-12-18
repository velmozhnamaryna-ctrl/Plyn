/**
 * The food catalogue of «Харчування» (see FOOD_DATA_SPEC.md).
 *
 * Every number belongs to one observation: one source, one sample, one
 * basis. Observations are never averaged, merged or copied between foods,
 * and a missing value is `null`, never 0.
 */

export const FOOD_CATEGORIES = ['vegetables', 'fruits', 'grains', 'dairy_eggs', 'meat_fish', 'legumes_nuts', 'beverages', 'other'] as const;
export type FoodCategory = (typeof FOOD_CATEGORIES)[number];

/**
 * The form of the product the values describe. A value for one form is
 * never shown for another (raw spinach is not boiled spinach).
 */
export const PREPARATIONS = ['raw', 'boiled', 'baked', 'dried', 'dry', 'brewed', 'canned', 'unspecified'] as const;
export type Preparation = (typeof PREPARATIONS)[number];

export const NUTRIENT_CODES = [
  'calcium_mg',
  'sodium_mg',
  'protein_g',
  'total_oxalate_mg',
  'soluble_oxalate_mg',
  'total_purines_mg',
] as const;
export type NutrientCode = (typeof NUTRIENT_CODES)[number];

/** The five indicators of the product card; oxalates have two separate measures. */
export const INDICATORS = ['calcium', 'sodium', 'protein', 'oxalates', 'purines'] as const;
export type Indicator = (typeof INDICATORS)[number];

export const INDICATOR_NUTRIENTS: Record<Indicator, readonly NutrientCode[]> = {
  calcium: ['calcium_mg'],
  sodium: ['sodium_mg'],
  protein: ['protein_g'],
  oxalates: ['total_oxalate_mg', 'soluble_oxalate_mg'],
  purines: ['total_purines_mg'],
};

export type MassUnit = 'mg' | 'g';

/**
 * How the source reports a value. Only `reported` carries a number; «not
 * detected» and «below the limit» are not zero.
 */
export type ValueQualifier = 'reported' | 'approximate' | 'below_limit' | 'not_detected';

/** What 100 g refers to, as the source states it. */
export type ObservationBasis = 'per_100g' | 'per_100g_fresh_weight' | 'per_100g_sample' | 'per_100g_wet_weight_edible_portion' | 'other';

export interface FoodSource {
  id: string;
  name: string;
  url?: string;
  doi?: string;
  license?: string;
  /** Re-use review state as recorded by the data team; absent = no open review. */
  reuseStatus?: string;
  attribution?: string;
  version?: string;
  accessDate?: string;
  notes?: string;
}

export interface FoodSourceRef {
  sourceId: string;
  externalRecordId?: string;
  originalName?: string;
  dataType?: string;
  sourceUrl?: string;
  releaseVersion?: string;
  accessDate?: string;
  matchStatus?: string;
  matchingNotes?: string;
}

export interface NutrientObservation {
  /** Unique within the catalogue. */
  id: string;
  nutrient: NutrientCode;
  sourceId: string;
  /** Record, table row or worksheet row in the source. */
  sourceRecord?: string;
  /** The sample as the source describes it (may differ from the food name). */
  sampleDescription?: string;
  qualifier: ValueQualifier;
  /** As reported; null unless the qualifier carries a number. */
  value: number | null;
  unit: MassUnit;
  basis: ObservationBasis;
  /** Value per 100 g, only when the basis is a mass of 100 g and units are known. */
  per100g: number | null;
  /** True when per100g was calculated from a portion, not reported per 100 g. */
  per100gCalculated: boolean;
  /** Number of analysed samples or data points, as reported (not interpreted). */
  sampleCount?: string;
  min?: number;
  max?: number;
  /** Source-specific derivation code (USDA), shown as is. */
  derivationCode?: string;
  primaryReference?: string;
  matchingNotes?: string;
  reviewStatus: string;
  /** Explicit per-observation publication flag of the data team, when given. */
  publishable?: boolean;
}

export interface Portion {
  labelUk: string;
  weightG: number;
  sourceId?: string;
}

export interface Food {
  id: string;
  nameUk: string;
  aliasesUk: string[];
  category: FoodCategory;
  preparation: Preparation;
  /** True when the form was read from the product name, not given by the data team. */
  preparationDerived: boolean;
  /** Foods of one product in different forms or variants. */
  variantGroup: string;
  recipeRequired: boolean;
  matchStatus: string;
  unmatchedReason?: string;
  reviewStatus: string;
  publishable: boolean;
  sourceRefs: FoodSourceRef[];
  observations: NutrientObservation[];
  portions: Portion[];
}

export interface FoodCatalog {
  /**
   * `public`: passed the publication gate (what the app ships).
   * `research-draft`: unreviewed data, allowed only in automated tests.
   */
  kind: 'public' | 'research-draft';
  schemaVersion: string;
  sources: FoodSource[];
  foods: Food[];
}

export const isFoodCategory = (value: string): value is FoodCategory => (FOOD_CATEGORIES as readonly string[]).includes(value);
