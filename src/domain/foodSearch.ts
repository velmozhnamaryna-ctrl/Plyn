/**
 * Search and filters of the food catalogue, in Ukrainian.
 *
 * Text is normalised (case, apostrophes, «ґ» as «г», punctuation), words
 * match by prefix and by a shared stem, so «картоплю» finds «Картопля» and
 * «буряки» finds «Буряк». Synonym groups (content/food/synonyms.ts) add the
 * other names of a product. Filters only narrow the list: none of them
 * ranks foods as better or worse.
 */
import { INDICATOR_NUTRIENTS, type Food, type FoodCategory, type Indicator, type Preparation } from '@/types/food';

export function normalizeSearchText(text: string): string {
  return text
    .toLocaleLowerCase('uk')
    .replace(/[’ʼ'`‘]/g, '')
    .replace(/ґ/g, 'г')
    .replace(/ё/g, 'е')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

const tokensOf = (text: string) => normalizeSearchText(text).split(' ').filter(Boolean);

function commonPrefix(a: string, b: string): number {
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i++;
  return i;
}

/**
 * A query word matches a word of a name by prefix (typing in progress) or by
 * a shared stem that differs only in a short ending: «картоплю» — «картопля»,
 * «буряки» — «буряк», «яйця» — «яйце», but not «бульба» — «бульйон».
 */
export function wordMatches(query: string, word: string): boolean {
  if (word.startsWith(query)) return true;
  const shorter = Math.min(query.length, word.length);
  const longer = Math.max(query.length, word.length);
  if (shorter < 4) return false;
  const shared = commonPrefix(query, word);
  return shared >= longer - 2 && shared >= shorter - 1 && (shared >= 4 || query.length === word.length);
}

const phraseIn = (phrase: string[], words: string[]) => phrase.length > 0 && phrase.every((p) => words.some((w) => wordMatches(p, w)));

export interface SearchOptions {
  /** Groups of interchangeable names, e.g. ["печериці", "шампіньйони"]. */
  synonyms: readonly (readonly string[])[];
  /** Other words that find a food: category and form labels. */
  termsOf: (food: Food) => string[];
}

interface IndexEntry {
  food: Food;
  /** Word lists by rank: name, aliases, synonyms, labels. */
  ranks: string[][];
}

export interface FoodSearchIndex {
  entries: IndexEntry[];
}

export function buildSearchIndex(foods: readonly Food[], options: SearchOptions): FoodSearchIndex {
  const groups = options.synonyms.map((g) => g.map(tokensOf));
  const entries = foods.map((food) => {
    const name = tokensOf(food.nameUk);
    const aliases = food.aliasesUk.flatMap(tokensOf);
    const own = [...name, ...aliases];
    const synonyms = groups.filter((g) => g.some((phrase) => phraseIn(phrase, own))).flatMap((g) => g.flat());
    const labels = options.termsOf(food).flatMap(tokensOf);
    return { food, ranks: [name, aliases, synonyms, labels] };
  });
  return { entries };
}

const collator = new Intl.Collator('uk');

/** Foods matching every word of the query, best matches first. An empty query returns all foods by name. */
export function searchFoods(index: FoodSearchIndex, query: string): Food[] {
  const words = tokensOf(query);
  if (words.length === 0) return index.entries.map((e) => e.food).sort((a, b) => collator.compare(a.nameUk, b.nameUk));
  const phrase = normalizeSearchText(query);
  const scored: { food: Food; score: number }[] = [];
  for (const entry of index.entries) {
    // Score of a word: its best list (name first), exact words before partial ones.
    let worst = -1;
    for (const word of words) {
      const rank = entry.ranks.findIndex((list) => list.some((w) => wordMatches(word, w)));
      if (rank < 0) {
        worst = -1;
        break;
      }
      const exact = entry.ranks[rank]!.includes(word);
      worst = Math.max(worst, rank * 2 + (exact ? 0 : 1));
    }
    if (worst < 0) continue;
    const startsWith = normalizeSearchText(entry.food.nameUk).startsWith(phrase);
    scored.push({ food: entry.food, score: startsWith ? -1 : worst });
  }
  return scored.sort((a, b) => a.score - b.score || collator.compare(a.food.nameUk, b.food.nameUk)).map((s) => s.food);
}

/* ------------------------------------------------------------ filters */

export interface FoodFilters {
  categories: FoodCategory[];
  preparations: Preparation[];
  /** Only foods that have data (a value or «not detected») for each of these. */
  withData: Indicator[];
  favoritesOnly: boolean;
}

export const NO_FILTERS: FoodFilters = {
  categories: [],
  preparations: [],
  withData: [],
  favoritesOnly: false,
};

export const activeFilterCount = (f: FoodFilters) =>
  f.categories.length + f.preparations.length + f.withData.length + (f.favoritesOnly ? 1 : 0);

export function hasData(food: Food, indicator: Indicator): boolean {
  const codes = INDICATOR_NUTRIENTS[indicator];
  return food.observations.some((o) => codes.includes(o.nutrient));
}

export function applyFilters(foods: readonly Food[], filters: FoodFilters, favorites: ReadonlySet<string>): Food[] {
  return foods.filter(
    (f) =>
      (filters.categories.length === 0 || filters.categories.includes(f.category)) &&
      (filters.preparations.length === 0 || filters.preparations.includes(f.preparation)) &&
      filters.withData.every((i) => hasData(f, i)) &&
      (!filters.favoritesOnly || favorites.has(f.id)),
  );
}

/** Other forms and variants of the same product; each keeps its own values. */
export function variantsOf(foods: readonly Food[], food: Food): Food[] {
  return foods.filter((f) => f.id !== food.id && f.variantGroup === food.variantGroup).sort((a, b) => collator.compare(a.nameUk, b.nameUk));
}
