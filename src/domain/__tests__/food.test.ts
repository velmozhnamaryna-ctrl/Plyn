/**
 * «Харчування»: import, publication gate, search, filters and portions.
 * The research draft is used only as a test set (it is not publishable).
 */
import { foodSynonyms } from '@/content/food/synonyms';
import { publicFoodCatalog } from '@/content/food/publicCatalog';
import publicJson from '@/content/food/public-catalog.json';
import { displayableCatalog } from '@/providers/NutritionProvider';
import type { Food, FoodCatalog, NutrientObservation } from '@/types/food';

import { researchCatalog, researchDraft, researchDraftJson } from '../../../test/foodResearchCatalog';
import { formFromName, importFoodCatalog } from '../foodImport';
import { MAX_PORTION_G, parsePortionGrams, portionValue, roundCalculated } from '../foodPortion';
import { publicationReport, publicSubset } from '../foodPublication';
import {
  applyFilters,
  buildSearchIndex,
  hasData,
  NO_FILTERS,
  normalizeSearchText,
  searchFoods,
  variantsOf,
  wordMatches,
} from '../foodSearch';

type Raw = Record<string, any>;

const draftJson = () => structuredClone(researchDraftJson) as Raw;
const byName = (catalog: FoodCatalog, name: string) => catalog.foods.find((f) => f.nameUk === name)!;
const of = (food: Food, code: NutrientObservation['nutrient']) => food.observations.filter((o) => o.nutrient === code);

describe('import of the research draft', () => {
  it('keeps every food, every value and no invented data', () => {
    const { catalog, issues } = researchDraft();
    expect(issues).toEqual([]);
    expect(catalog.kind).toBe('research-draft');
    expect(catalog.foods).toHaveLength(100);
    expect(catalog.foods.every((f) => !f.publishable)).toBe(true);

    const json = draftJson();
    // Every number shown comes from the draft exactly as reported.
    for (const raw of json.foods as Raw[]) {
      const food = catalog.foods.find((f) => f.id === raw.id)!;
      for (const o of raw.nutrient_observations as Raw[]) {
        const imported = food.observations.find((x) => x.id === `usda_fdc:${o.source_food_nutrient_id}`)!;
        expect([imported.value, imported.per100g, imported.unit]).toEqual([o.original_value, o.normalized_value_per_100g, o.original_unit]);
      }
    }
    const usda = catalog.foods.flatMap((f) => f.observations).filter((o) => o.sourceId === 'usda_fdc');
    expect(usda).toHaveLength(258);
    // 47 oxalate candidates: 46 report a total, 44 a soluble value (2 of them «not detected»); 27 purine candidates.
    expect(catalog.foods.flatMap((f) => of(f, 'total_oxalate_mg'))).toHaveLength(46);
    expect(catalog.foods.flatMap((f) => of(f, 'soluble_oxalate_mg'))).toHaveLength(44);
    expect(catalog.foods.flatMap((f) => of(f, 'total_purines_mg'))).toHaveLength(27);
  });

  it('never turns a missing value into zero', () => {
    const catalog = researchCatalog();
    // Unmatched foods and dishes have no observations at all.
    const borshch = byName(catalog, 'Борщ');
    expect(borshch).toMatchObject({
      matchStatus: 'unmatched',
      recipeRequired: true,
      observations: [],
    });
    expect(['calcium', 'sodium', 'protein', 'oxalates', 'purines'].some((i) => hasData(borshch, i as never))).toBe(false);

    // «Not detected» is kept as such, without a number; «not reported» is no observation.
    const cabbage = byName(catalog, 'Капуста білоголова свіжа');
    expect(of(cabbage, 'soluble_oxalate_mg')).toEqual([
      expect.objectContaining({
        qualifier: 'not_detected',
        value: null,
        per100g: null,
      }),
    ]);
    const spinach = byName(catalog, 'Шпинат сирий');
    expect(
      of(spinach, 'soluble_oxalate_mg')
        .map((o) => o.id)
        .sort(),
    ).toEqual(['ox_review_020:soluble', 'ox_review_023:soluble', 'ox_review_024:soluble', 'ox_review_025:soluble'].sort());
    const pear = byName(catalog, 'Груша свіжа');
    expect(pear.observations.map((o) => o.id)).not.toContain('ox_review_030:total'); // total not reported
    expect(pear.observations.map((o) => o.id)).toContain('ox_review_030:soluble');

    // A zero exists only where the source reported 0.
    const zeros = catalog.foods.flatMap((f) => f.observations.filter((o) => o.value === 0).map((o) => `${f.id}:${o.nutrient}`));
    const sourceZeros = (draftJson().foods as Raw[]).flatMap((f) =>
      (f.nutrient_observations as Raw[]).filter((o) => o.original_value === 0).map((o) => `${f.id}:${o.nutrient_code}`),
    );
    expect(zeros.sort()).toEqual(sourceZeros.sort());
  });

  it('keeps raw and cooked forms apart and refuses a sample of another form', () => {
    const catalog = researchCatalog();
    const raw = byName(catalog, 'Буряк сирий');
    const boiled = byName(catalog, 'Буряк варений');
    expect([raw.preparation, boiled.preparation]).toEqual(['raw', 'boiled']);
    expect(of(raw, 'calcium_mg').map((o) => o.value)).toEqual([13.82]);
    expect(of(boiled, 'calcium_mg').map((o) => o.value)).toEqual([16]);
    const ids = new Set(raw.observations.map((o) => o.id));
    expect(boiled.observations.some((o) => ids.has(o.id))).toBe(false);
    expect(variantsOf(catalog.foods, raw).map((f) => f.nameUk)).toEqual(['Буряк варений']);

    // A raw-spinach measurement attached to boiled spinach is not imported.
    const json = draftJson();
    const boiledSpinach = (json.foods as Raw[]).find((f) => f.name_uk === 'Шпинат варений')!;
    const rawSample = (json.foods as Raw[]).find((f) => f.name_uk === 'Шпинат сирий')!.oxalate_evidence_candidates[0];
    boiledSpinach.oxalate_evidence_candidates.push({
      ...rawSample,
      evidence_id: 'moved_raw_sample',
    });
    const result = importFoodCatalog(json, 'research-draft');
    expect(result.issues).toEqual([
      expect.objectContaining({
        observationId: 'moved_raw_sample:total',
        reason: 'sample-form-differs',
      }),
      expect.objectContaining({
        observationId: 'moved_raw_sample:soluble',
        reason: 'sample-form-differs',
      }),
    ]);
    expect(byName(result.catalog, 'Шпинат варений').observations.some((o) => o.id.startsWith('moved_raw_sample'))).toBe(false);
  });

  it('keeps separate measurements separate (no averages)', () => {
    const spinach = byName(researchCatalog(), 'Шпинат сирий');
    expect(of(spinach, 'total_oxalate_mg').map((o) => o.value)).toEqual([2350, 460, 390, 978, 329.6, 1370]);
    expect(of(spinach, 'total_purines_mg').map((o) => [o.sampleDescription, o.value])).toEqual([
      ['Шпинат зрілий сирий', 51.3],
      ['Шпинат молодий сирий', 171.8],
    ]);
    // Bases are kept as reported, not unified.
    expect(of(spinach, 'total_oxalate_mg')[0]!.basis).toBe('per_100g_fresh_weight');
    expect(of(spinach, 'total_purines_mg')[0]!.basis).toBe('per_100g_wet_weight_edible_portion');
  });

  it('skips values in units that do not match the nutrient, and non-numbers', () => {
    const json = draftJson();
    const carrot = (json.foods as Raw[]).find((f) => f.name_uk === 'Морква сира')!;
    carrot.nutrient_observations[0].original_unit = 'g'; // calcium in grams
    carrot.nutrient_observations[1].original_unit = 'µg';
    carrot.nutrient_observations[2].original_value = 'n/a';
    const { catalog, issues } = importFoodCatalog(json, 'research-draft');
    expect(issues.map((i) => i.reason)).toEqual(['unit-mismatch', 'unit-mismatch', 'invalid-value']);
    expect(byName(catalog, 'Морква сира').observations.filter((o) => o.sourceId === 'usda_fdc')).toEqual([]);
  });

  it('reads the form of a product from whole words only', () => {
    expect(formFromName('Буряк сирий')).toBe('raw');
    expect(formFromName('Сир твердий')).toBe('unspecified'); // «сир» is cheese, not «raw»
    expect(formFromName('Чай чорний заварений')).toBe('brewed');
    expect(formFromName('Вівсяна каша на воді')).toBe('unspecified');
    expect(formFromName('Банан')).toBe('unspecified');
  });
});

describe('publication gate', () => {
  it('publishes nothing from the research draft', () => {
    const catalog = researchCatalog();
    expect(publicSubset(catalog)).toMatchObject({
      kind: 'public',
      foods: [],
      sources: [],
    });
    expect(new Set(publicationReport(catalog).map((r) => r.rejection))).toEqual(new Set(['not-publishable']));
  });

  it('requires approval of the food, of each value and of the source rights', () => {
    const json = draftJson();
    const spinach = (json.foods as Raw[]).find((f) => f.name_uk === 'Шпинат сирий')!;
    spinach.publishable = true; // flag alone is not enough
    expect(publicSubset(importFoodCatalog(json, 'public').catalog).foods).toEqual([]);

    spinach.review_status = 'approved_for_publication';
    // Food approved, but no value approved yet → not shown.
    expect(publicationReport(importFoodCatalog(json, 'public').catalog).find((r) => r.foodId === spinach.id)?.rejection).toBe(
      'no-approved-observations',
    );

    for (const o of spinach.nutrient_observations as Raw[]) o.review_status = 'approved_for_publication';
    for (const c of spinach.oxalate_evidence_candidates as Raw[]) c.review_status = 'approved_for_publication'; // still publishable: false
    for (const c of spinach.purine_evidence_candidates as Raw[]) {
      c.review_status = 'approved_for_publication';
      c.publishable = true; // source licence unknown
    }
    const published = publicSubset(importFoodCatalog(json, 'public').catalog);
    expect(published.foods.map((f) => f.id)).toEqual([spinach.id]);
    expect(published.foods[0]!.observations.map((o) => o.nutrient).sort()).toEqual(['calcium_mg', 'protein_g', 'sodium_mg']);
    expect(published.sources.map((s) => s.id)).toEqual(['usda_fdc']);
  });

  it('never publishes unmatched foods or dishes without a recipe', () => {
    const json = draftJson();
    for (const f of json.foods as Raw[]) {
      f.publishable = true;
      f.review_status = 'approved_for_publication';
      for (const o of f.nutrient_observations as Raw[]) o.review_status = 'approved_for_publication';
    }
    const published = publicSubset(importFoodCatalog(json, 'public').catalog);
    expect(published.foods.some((f) => f.matchStatus === 'unmatched' || f.recipeRequired)).toBe(false);
    expect(published.foods.flatMap((f) => f.observations).every((o) => o.sourceId === 'usda_fdc')).toBe(true);
  });

  it('ships a public catalogue without research data', () => {
    expect(publicFoodCatalog).toMatchObject({ kind: 'public', foods: [] });
    const text = JSON.stringify(publicJson);
    for (const marker of ['food_001', 'ox_review_', 'purine_r3_', 'research_draft', 'salgado2023']) expect(text).not.toContain(marker);
    // Even if research foods were pasted into the public file, the gate would hide them.
    const pasted = {
      ...publicJson,
      sources: draftJson().sources,
      foods: draftJson().foods,
    };
    expect(publicSubset(importFoodCatalog(pasted, 'public').catalog).foods).toEqual([]);
  });

  it('shows a research draft only in automated tests', () => {
    const draft = researchCatalog();
    expect(displayableCatalog(draft, 'production').foods).toEqual([]);
    expect(displayableCatalog(draft, 'development').foods).toEqual([]);
    expect(displayableCatalog(draft, 'test')).toBe(draft);
  });
});

describe('search', () => {
  const catalog = researchCatalog();
  const index = buildSearchIndex(catalog.foods, {
    synonyms: foodSynonyms,
    termsOf: (f) => ({ meat_fish: ['М’ясо, риба та морепродукти'], vegetables: ['Овочі'] })[f.category as string] ?? [],
  });
  const names = (q: string) => searchFoods(index, q).map((f) => f.nameUk);

  it('normalises Ukrainian text', () => {
    expect(normalizeSearchText('  М’ЯСО-Ґриль, 2,5%  ')).toBe('мясо гриль 2 5');
    expect(wordMatches('картоплю', 'картопля')).toBe(true);
    expect(wordMatches('буряки', 'буряк')).toBe(true);
    expect(wordMatches('яйця', 'яйце')).toBe(true);
    expect(wordMatches('бульба', 'бульйон')).toBe(false);
    expect(wordMatches('кава', 'кавун')).toBe(false);
  });

  it('finds foods by name, inflected forms, synonyms and categories', () => {
    expect(names('картоплю')).toEqual(['Вареники з картоплею', 'Картопля варена без шкірки', 'Картопля запечена зі шкіркою']);
    expect(names('БУРЯК варений')).toEqual(['Буряк варений']);
    expect(names('бульба')).toEqual(['Вареники з картоплею', 'Картопля варена без шкірки', 'Картопля запечена зі шкіркою']);
    expect(names('шампіньйони')).toEqual(['Печериці варені']);
    expect(names('сьомга')).toEqual(['Лосось запечений']);
    expect(names('гречку')).toEqual(['Гречка варена', 'Гречка суха']);
    expect(names('ґречка')).toEqual(['Гречка варена', 'Гречка суха']);
    expect(names('мясо')).toHaveLength(15);
    expect(names('молоко 2,5')).toEqual(['Молоко 2,5%']);
    expect(names('кава')).toEqual(['Кава заварена']);
    expect(names('ананас')).toEqual([]);
    expect(names('')).toHaveLength(100);
  });
});

describe('filters', () => {
  const catalog = researchCatalog();
  it('narrow by category, form, available data and saved foods', () => {
    const boiledVegetables = applyFilters(
      catalog.foods,
      { ...NO_FILTERS, categories: ['vegetables'], preparations: ['boiled'] },
      new Set(),
    );
    expect(boiledVegetables.map((f) => f.nameUk).sort()).toEqual(
      [
        'Баклажан варений',
        'Броколі варена',
        'Буряк варений',
        'Гарбуз варений',
        'Картопля варена без шкірки',
        'Цвітна капуста варена',
        'Шпинат варений',
      ].sort(),
    );
    expect(applyFilters(catalog.foods, { ...NO_FILTERS, withData: ['oxalates'] }, new Set())).toHaveLength(29);
    expect(
      applyFilters(catalog.foods, { ...NO_FILTERS, withData: ['oxalates', 'purines'] }, new Set()).every((f) => hasData(f, 'purines')),
    ).toBe(true);
    expect(applyFilters(catalog.foods, { ...NO_FILTERS, withData: ['calcium'] }, new Set())).toHaveLength(86);
    expect(applyFilters(catalog.foods, { ...NO_FILTERS, favoritesOnly: true }, new Set(['food_003'])).map((f) => f.id)).toEqual([
      'food_003',
    ]);
    expect(applyFilters(catalog.foods, NO_FILTERS, new Set())).toHaveLength(100);
  });
});

describe('portions', () => {
  const beet = byName(researchCatalog(), 'Буряк сирий');
  const cabbage = byName(researchCatalog(), 'Капуста білоголова свіжа');

  it('scales only values per 100 g', () => {
    expect(portionValue(of(beet, 'calcium_mg')[0]!, 150)).toBeCloseTo(20.73);
    expect(portionValue(of(beet, 'protein_g')[0]!, 50)).toBeCloseTo(0.84375);
    expect(portionValue(of(beet, 'total_oxalate_mg')[0]!, 200)).toBe(134);
    // «Not detected» is not scaled into a number.
    expect(portionValue(of(cabbage, 'soluble_oxalate_mg')[0]!, 100)).toBeNull();
    expect(portionValue({ ...of(beet, 'calcium_mg')[0]!, basis: 'other', per100g: null }, 100)).toBeNull();
    expect(portionValue(of(beet, 'calcium_mg')[0]!, 0)).toBeNull();
  });

  it('parses a portion in grams', () => {
    expect(parsePortionGrams('')).toEqual({});
    expect(parsePortionGrams('150')).toEqual({ grams: 150 });
    expect(parsePortionGrams('150,5 г')).toEqual({ grams: 150.5 });
    expect(parsePortionGrams('0')).toEqual({ error: 'too-small' });
    expect(parsePortionGrams('-5')).toEqual({ error: 'invalid' });
    expect(parsePortionGrams('200 мл')).toEqual({ error: 'invalid' }); // no ml → g without density
    expect(parsePortionGrams(String(MAX_PORTION_G + 1))).toEqual({
      error: 'too-large',
    });
  });

  it('rounds calculated values without adding precision', () => {
    expect(roundCalculated(20.73)).toBe(20.7);
    expect(roundCalculated(0.84375)).toBe(0.84);
    expect(roundCalculated(134.4)).toBe(134);
  });
});
