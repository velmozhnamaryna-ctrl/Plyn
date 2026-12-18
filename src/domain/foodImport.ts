/**
 * Converts catalogue data in the FOOD_DATA_SPEC format (snake_case JSON, as
 * prepared by the data team) into the app's model.
 *
 * The conversion only re-labels what the data says. It never fills in a
 * missing value, never copies values between foods or forms, and skips
 * (with an issue) anything it cannot represent faithfully: unknown units,
 * a unit that does not match the nutrient, a non-numeric «reported» value,
 * a sample of another form than the food. Publication is decided
 * separately (foodPublication.ts).
 */
import {
  FOOD_CATEGORIES,
  NUTRIENT_CODES,
  type Food,
  type FoodCatalog,
  type FoodCategory,
  type FoodSource,
  type FoodSourceRef,
  type MassUnit,
  type NutrientCode,
  type NutrientObservation,
  type ObservationBasis,
  type Portion,
  type Preparation,
  type ValueQualifier,
} from '@/types/food';

import { normalizeSearchText } from './foodSearch';

/* ------------------------------------------------------------------ input */

type Raw = Record<string, unknown>;

export interface ImportIssue {
  foodId?: string;
  observationId?: string;
  reason:
    | 'unknown-category'
    | 'unknown-nutrient'
    | 'unit-mismatch'
    | 'invalid-value'
    | 'unknown-qualifier'
    | 'sample-form-differs'
    | 'duplicate-id'
    | 'invalid-portion';
  detail?: string;
}

export interface ImportResult {
  catalog: FoodCatalog;
  issues: ImportIssue[];
}

const str = (v: unknown): string | undefined => (typeof v === 'string' && v.trim() !== '' ? v.trim() : undefined);
const idText = (v: unknown): string | undefined => (typeof v === 'number' && Number.isFinite(v) ? String(v) : str(v));
const num = (v: unknown): number | undefined => (typeof v === 'number' && Number.isFinite(v) ? v : undefined);
const arr = (v: unknown): Raw[] => (Array.isArray(v) ? v.filter((x): x is Raw => typeof x === 'object' && x !== null) : []);

/* ------------------------------------------------------- product form */

const FORM_WORDS: Record<Exclude<Preparation, 'unspecified'>, readonly string[]> = {
  raw: ['сирий', 'сира', 'сире', 'сирі', 'свіжий', 'свіжа', 'свіже', 'свіжі'],
  boiled: ['варений', 'варена', 'варене', 'варені'],
  baked: ['запечений', 'запечена', 'запечене', 'запечені'],
  dried: ['сушений', 'сушена', 'сушене', 'сушені'],
  dry: ['сухий', 'суха', 'сухе', 'сухі'],
  brewed: ['заварений', 'заварена', 'заварене', 'заварені'],
  canned: ['консервований', 'консервована', 'консервоване', 'консервовані'],
};

/**
 * The form named in a Ukrainian product or sample name by whole words
 * («Буряк варений», «Сира капуста»). Several forms or none → unspecified;
 * nothing is inferred from the kind of product.
 */
export function formFromName(name: string): Preparation {
  const words = new Set(normalizeSearchText(name).split(' '));
  const found = (Object.keys(FORM_WORDS) as (keyof typeof FORM_WORDS)[]).filter((form) => FORM_WORDS[form].some((w) => words.has(w)));
  return found.length === 1 ? found[0]! : 'unspecified';
}

const PREPARATION_VALUES = new Set<string>(['raw', 'boiled', 'baked', 'dried', 'dry', 'brewed', 'canned', 'unspecified']);

/** Group key of a product's variants: the explicit group, or the stem of the first word of its name. */
export function variantGroupOf(nameUk: string, explicit?: string): string {
  if (explicit) return explicit;
  const first = normalizeSearchText(nameUk).split(' ')[0] ?? '';
  return first.length > 5 ? first.slice(0, 5) : first;
}

/* ------------------------------------------------------------ values */

const NUTRIENT_UNIT: Record<NutrientCode, MassUnit> = {
  calcium_mg: 'mg',
  sodium_mg: 'mg',
  protein_g: 'g',
  total_oxalate_mg: 'mg',
  soluble_oxalate_mg: 'mg',
  total_purines_mg: 'mg',
};

const NUTRIENTS = new Set<string>(NUTRIENT_CODES);

function basisOf(raw: string | undefined): ObservationBasis {
  switch (raw) {
    case '100g':
    case 'per_100g':
      return 'per_100g';
    case 'mg_per_100g_fresh_weight_as_reported':
      return 'per_100g_fresh_weight';
    case 'mg_per_100g_sample_as_reported':
      return 'per_100g_sample';
    case 'mg_per_100g_wet_weight_edible_portion_as_reported':
      return 'per_100g_wet_weight_edible_portion';
    default:
      return 'other';
  }
}

/** null = the source reported nothing (no observation is created). */
function qualifierOf(raw: string | undefined): ValueQualifier | null | 'unknown' {
  switch (raw) {
    case undefined:
    case 'reported_numeric':
    case 'reported':
      return 'reported';
    case 'approximate':
    case 'estimated':
      return 'approximate';
    case 'below_limit':
    case 'below_detection_limit':
    case 'below_quantification_limit':
      return 'below_limit';
    case 'not_detected':
      return 'not_detected';
    case 'not_reported':
      return null;
    default:
      return 'unknown';
  }
}

interface ObservationDraft {
  id: string;
  nutrient: string;
  sourceId: string;
  sourceRecord?: string;
  sampleDescription?: string;
  qualifier: string | undefined;
  value: unknown;
  unit: string | undefined;
  basis: string | undefined;
  normalizedPer100g?: unknown;
  portionWeightG?: unknown;
  sampleCount?: string;
  min?: unknown;
  max?: unknown;
  derivationCode?: string;
  primaryReference?: string;
  matchingNotes?: string;
  reviewStatus: string;
  publishable?: boolean;
}

function toObservation(
  d: ObservationDraft,
  food: { id: string; preparation: Preparation },
  issues: ImportIssue[],
): NutrientObservation | null {
  const issue = (reason: ImportIssue['reason'], detail?: string) => {
    issues.push({ foodId: food.id, observationId: d.id, reason, detail });
    return null;
  };
  if (!NUTRIENTS.has(d.nutrient)) return issue('unknown-nutrient', d.nutrient);
  const nutrient = d.nutrient as NutrientCode;
  const qualifier = qualifierOf(d.qualifier);
  if (qualifier === null) return null; // not reported: no data, not zero
  if (qualifier === 'unknown') return issue('unknown-qualifier', d.qualifier);
  if (d.unit !== NUTRIENT_UNIT[nutrient]) return issue('unit-mismatch', `${d.unit ?? '—'} ≠ ${NUTRIENT_UNIT[nutrient]}`);

  // A measurement of raw spinach is not a measurement of boiled spinach.
  if (d.sampleDescription) {
    const sampleForm = formFromName(d.sampleDescription);
    if (sampleForm !== 'unspecified' && food.preparation !== 'unspecified' && sampleForm !== food.preparation) {
      return issue('sample-form-differs', `${sampleForm} ≠ ${food.preparation}`);
    }
  }

  const value = num(d.value);
  const carriesNumber = qualifier === 'reported' || qualifier === 'approximate';
  if (carriesNumber && (value === undefined || value < 0)) return issue('invalid-value');
  const basis = basisOf(d.basis);

  let per100g: number | null = null;
  let per100gCalculated = false;
  if (carriesNumber && value !== undefined) {
    if (basis !== 'other') per100g = value;
    else {
      // A portion basis: per 100 g only with a known portion mass.
      const portion = num(d.portionWeightG);
      const normalized = num(d.normalizedPer100g);
      if (portion !== undefined && portion > 0 && normalized !== undefined && normalized >= 0) {
        per100g = normalized;
        per100gCalculated = true;
      }
    }
  }

  const min = num(d.min);
  const max = num(d.max);
  return {
    id: d.id,
    nutrient,
    sourceId: d.sourceId,
    sourceRecord: d.sourceRecord,
    sampleDescription: d.sampleDescription,
    qualifier,
    value: carriesNumber ? (value ?? null) : null,
    unit: NUTRIENT_UNIT[nutrient],
    basis,
    per100g,
    per100gCalculated,
    sampleCount: d.sampleCount,
    min,
    max,
    derivationCode: d.derivationCode,
    primaryReference: d.primaryReference,
    matchingNotes: d.matchingNotes,
    reviewStatus: d.reviewStatus,
    publishable: d.publishable,
  };
}

/** Observations in the spec layout and the draft's evidence candidates, as drafts. */
function observationDrafts(f: Raw, foodId: string): ObservationDraft[] {
  const drafts: ObservationDraft[] = [];
  for (const o of arr(f.nutrient_observations)) {
    const sourceId = str(o.source_id) ?? str(o.source_ref_id) ?? 'unknown';
    const recordId = idText(o.source_food_nutrient_id) ?? idText(o.id);
    drafts.push({
      id: recordId ? `${sourceId}:${recordId}` : `${foodId}:${sourceId}:${str(o.nutrient_code) ?? '?'}`,
      nutrient: str(o.nutrient_code) ?? '',
      sourceId,
      sourceRecord: idText(o.source_food_id) ?? idText(o.external_record_id),
      qualifier: str(o.qualifier),
      value: o.original_value,
      unit: str(o.original_unit),
      basis: str(o.original_basis),
      normalizedPer100g: o.normalized_value_per_100g,
      portionWeightG: o.portion_weight_g,
      sampleCount: idText(o.data_points),
      min: o.min,
      max: o.max,
      derivationCode: idText(o.derivation_id),
      matchingNotes: str(o.uncertainty_notes) ?? str(o.footnote),
      reviewStatus: str(o.review_status) ?? 'draft',
      publishable: typeof o.publishable === 'boolean' ? o.publishable : undefined,
    });
  }
  for (const c of arr(f.oxalate_evidence_candidates)) {
    const evidence = str(c.evidence_id) ?? `${foodId}:oxalate`;
    const common = {
      sourceId: str(c.source_id) ?? 'unknown',
      sourceRecord: [
        idText(c.table_number) && `таблиця ${idText(c.table_number)}`,
        idText(c.table_display_row) && `рядок ${idText(c.table_display_row)}`,
      ]
        .filter(Boolean)
        .join(', '),
      sampleDescription: str(c.sample_description_uk),
      unit: 'mg',
      basis: str(c.basis),
      sampleCount: idText(c.n_as_reported),
      primaryReference: str(c.primary_doi) ? `DOI ${str(c.primary_doi)}` : undefined,
      matchingNotes: str(c.matching_notes),
      reviewStatus: str(c.review_status) ?? 'draft',
      publishable: typeof c.publishable === 'boolean' ? c.publishable : undefined,
    };
    drafts.push({
      ...common,
      id: `${evidence}:total`,
      nutrient: 'total_oxalate_mg',
      qualifier: str(c.total_qualifier),
      value: c.total_oxalate_mg_per_100g,
    });
    drafts.push({
      ...common,
      id: `${evidence}:soluble`,
      nutrient: 'soluble_oxalate_mg',
      qualifier: str(c.soluble_qualifier),
      value: c.soluble_oxalate_mg_per_100g,
    });
  }
  for (const c of arr(f.purine_evidence_candidates)) {
    drafts.push({
      id: str(c.evidence_id) ?? `${foodId}:purines`,
      nutrient: 'total_purines_mg',
      sourceId: str(c.source_id) ?? 'unknown',
      sourceRecord: [
        idText(c.table_number) && `таблиця ${idText(c.table_number)}`,
        idText(c.worksheet_row) && `рядок ${idText(c.worksheet_row)}`,
      ]
        .filter(Boolean)
        .join(', '),
      sampleDescription: str(c.sample_description_uk),
      qualifier: str(c.qualifier),
      value: c.total_four_purine_bases_mg_per_100g,
      unit: 'mg',
      basis: str(c.basis),
      sampleCount: idText(c.n_as_reported),
      primaryReference: str(c.primary_reference_as_listed),
      matchingNotes: str(c.matching_notes),
      reviewStatus: str(c.review_status) ?? 'draft',
      publishable: typeof c.publishable === 'boolean' ? c.publishable : undefined,
    });
  }
  return drafts;
}

/* ------------------------------------------------------------- import */

function toSource(s: Raw): FoodSource | null {
  const id = str(s.id);
  const name = str(s.name);
  if (!id || !name) return null;
  return {
    id,
    name,
    url: str(s.url),
    doi: str(s.doi),
    license: str(s.license),
    reuseStatus: str(s.reuse_status),
    attribution: str(s.attribution),
    version: str(s.release_version) ?? str(s.version),
    accessDate: str(s.access_date) ?? str(s.date_checked),
    notes: str(s.notes_uk),
  };
}

function toSourceRef(r: Raw): FoodSourceRef {
  return {
    sourceId: str(r.source_id) ?? 'unknown',
    externalRecordId: idText(r.external_record_id),
    originalName: str(r.original_name),
    dataType: str(r.data_type),
    sourceUrl: str(r.source_url),
    releaseVersion: str(r.release_version),
    accessDate: str(r.access_date),
    matchStatus: str(r.match_status),
    matchingNotes: str(r.matching_notes),
  };
}

const CATEGORIES = new Set<string>(FOOD_CATEGORIES);

export function importFoodCatalog(json: unknown, kind: FoodCatalog['kind']): ImportResult {
  const root = (typeof json === 'object' && json !== null ? json : {}) as Raw;
  const issues: ImportIssue[] = [];
  const sources = arr(root.sources)
    .map(toSource)
    .filter((s): s is FoodSource => s !== null);

  const seenFoods = new Set<string>();
  const seenObservations = new Set<string>();
  const foods: Food[] = [];
  for (const f of arr(root.foods)) {
    const id = str(f.id);
    const nameUk = str(f.name_uk);
    if (!id || !nameUk) continue;
    if (seenFoods.has(id)) {
      issues.push({ foodId: id, reason: 'duplicate-id' });
      continue;
    }
    seenFoods.add(id);
    const category = str(f.category);
    if (!category || !CATEGORIES.has(category)) {
      issues.push({ foodId: id, reason: 'unknown-category', detail: category });
      continue;
    }
    const explicitForm = str(f.preparation);
    const preparation: Preparation =
      explicitForm && PREPARATION_VALUES.has(explicitForm) ? (explicitForm as Preparation) : formFromName(nameUk);
    const observations: NutrientObservation[] = [];
    for (const draft of observationDrafts(f, id)) {
      if (seenObservations.has(draft.id)) {
        issues.push({
          foodId: id,
          observationId: draft.id,
          reason: 'duplicate-id',
        });
        continue;
      }
      seenObservations.add(draft.id);
      const o = toObservation(draft, { id, preparation }, issues);
      if (o) observations.push(o);
    }
    const portions: Portion[] = [];
    for (const p of arr(f.portions)) {
      const label = str(p.label_uk);
      const weight = num(p.weight_g);
      if (label && weight !== undefined && weight > 0)
        portions.push({
          labelUk: label,
          weightG: weight,
          sourceId: str(p.source_ref_id),
        });
      else issues.push({ foodId: id, reason: 'invalid-portion' });
    }
    foods.push({
      id,
      nameUk,
      aliasesUk: Array.isArray(f.aliases_uk) ? f.aliases_uk.map(str).filter((a): a is string => Boolean(a)) : [],
      category: category as FoodCategory,
      preparation,
      preparationDerived: !explicitForm,
      variantGroup: variantGroupOf(nameUk, str(f.variant_group)),
      recipeRequired: f.recipe_required === true,
      matchStatus: str(f.match_status) ?? 'unmatched',
      unmatchedReason: str(f.unmatched_reason_uk),
      reviewStatus: str(f.review_status) ?? 'draft',
      publishable: f.publishable === true,
      sourceRefs: arr(f.source_food_refs).map(toSourceRef),
      observations,
      portions,
    });
  }
  return {
    catalog: {
      kind,
      schemaVersion: str(root.schema_version) ?? '?',
      sources,
      foods,
    },
    issues,
  };
}
