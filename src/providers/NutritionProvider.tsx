/**
 * «Харчування»: the food catalogue (shipped with the app, works offline) and
 * the user's saved and recently viewed foods (in the medical database —
 * encrypted in protected mode, in memory in demo mode).
 *
 * Only a public catalogue (passed the publication gate) is shown. The
 * research draft is accepted only by automated tests, so unreviewed data
 * can never reach a build.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import { foodSynonyms } from '@/content/food/synonyms';
import { createFoodListRepository } from '@/data/repositories/foodListRepository';
import { buildSearchIndex, type FoodSearchIndex } from '@/domain/foodSearch';
import { uk } from '@/i18n/uk';
import type { Food, FoodCatalog } from '@/types/food';

import { useAppData } from './AppDataProvider';

const EMPTY_PUBLIC: FoodCatalog = {
  kind: 'public',
  schemaVersion: '0',
  sources: [],
  foods: [],
};

/** A research draft outside automated tests is replaced by an empty catalogue. */
export function displayableCatalog(catalog: FoodCatalog, env: string | undefined = process.env.NODE_ENV): FoodCatalog {
  if (catalog.kind === 'public') return catalog;
  return env === 'test' ? catalog : EMPTY_PUBLIC;
}

type ListsState =
  | { status: 'loading' }
  | { status: 'error' }
  | {
      status: 'ready';
      favorites: string[];
      recent: string[];
      saveFailed: boolean;
    };

export interface NutritionData {
  catalog: FoodCatalog;
  index: FoodSearchIndex;
  foodById(id: string): Food | undefined;
  /** Saved food ids, newest first (may include foods no longer in the catalogue). */
  favorites: string[];
  favoriteSet: ReadonlySet<string>;
  /** Recently viewed food ids, newest first. */
  recent: string[];
  saveFailed: boolean;
}

export interface NutritionActions {
  setFavorite(foodId: string, favorite: boolean): Promise<void>;
  markViewed(foodId: string): Promise<void>;
  clearRecent(): Promise<void>;
}

interface NutritionContextValue {
  catalog: FoodCatalog;
  index: FoodSearchIndex;
  foods: ReadonlyMap<string, Food>;
  lists: ListsState;
  actions: NutritionActions;
  retry(): void;
}

const NutritionContext = createContext<NutritionContextValue | null>(null);

export function NutritionProvider({ catalog: given, children }: { catalog: FoodCatalog; children: ReactNode }) {
  const app = useAppData();
  const db = app.state.status === 'ready' ? app.state.medicalDb : null;
  const { runExclusive } = app;
  const repo = useMemo(() => (db ? createFoodListRepository(db) : null), [db]);

  const catalog = useMemo(() => displayableCatalog(given), [given]);
  const foods = useMemo(() => new Map(catalog.foods.map((f) => [f.id, f])), [catalog]);
  const index = useMemo(
    () =>
      buildSearchIndex(catalog.foods, {
        synonyms: foodSynonyms,
        termsOf: (f) => [uk.nutrition.categories[f.category], uk.nutrition.preparations[f.preparation]],
      }),
    [catalog],
  );

  const [box, setBox] = useState<{ owner: unknown; value: ListsState }>({
    owner: null,
    value: { status: 'loading' },
  });
  const [attempt, setAttempt] = useState(0);
  const lists = useMemo<ListsState>(() => (repo && box.owner === repo ? box.value : { status: 'loading' }), [repo, box]);

  const read = useCallback(
    async (r: NonNullable<typeof repo>): Promise<ListsState> => {
      const [favorites, recent] = await runExclusive(() => Promise.all([r.favorites(), r.recent()]));
      return { status: 'ready', favorites, recent, saveFailed: false };
    },
    [runExclusive],
  );

  useEffect(() => {
    if (!repo) return;
    let cancelled = false;
    (async () => {
      try {
        const value = await read(repo);
        if (!cancelled) setBox({ owner: repo, value });
      } catch {
        if (!cancelled) setBox({ owner: repo, value: { status: 'error' } });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [repo, read, attempt]);

  const write = useCallback(
    async (task: (r: NonNullable<typeof repo>) => Promise<void>) => {
      if (!repo) throw new Error('Storage is not ready.');
      try {
        await runExclusive(() => task(repo));
      } catch (error) {
        setBox((b) => (b.owner === repo && b.value.status === 'ready' ? { ...b, value: { ...b.value, saveFailed: true } } : b));
        throw error;
      }
      const value = await read(repo);
      setBox((b) => (b.owner === repo ? { owner: repo, value } : b));
    },
    [repo, runExclusive, read],
  );

  const actions = useMemo<NutritionActions>(
    () => ({
      setFavorite: (id, favorite) => write((r) => r.setFavorite(id, favorite)),
      markViewed: (id) => write((r) => r.markViewed(id)),
      clearRecent: () => write((r) => r.clearRecent()),
    }),
    [write],
  );
  const retry = useCallback(() => setAttempt((a) => a + 1), []);
  const value = useMemo(() => ({ catalog, index, foods, lists, actions, retry }), [catalog, index, foods, lists, actions, retry]);
  return <NutritionContext.Provider value={value}>{children}</NutritionContext.Provider>;
}

function useNutritionContext(): NutritionContextValue {
  const context = useContext(NutritionContext);
  if (!context) throw new Error('Nutrition hooks must be used inside NutritionProvider.');
  return context;
}

export const useNutritionStatus = () => useNutritionContext().lists.status;
export const useNutritionRetry = () => useNutritionContext().retry;

/** For screens rendered once the saved lists are loaded. */
export function useNutrition(): NutritionData & NutritionActions {
  const { catalog, index, foods, lists, actions } = useNutritionContext();
  if (lists.status !== 'ready') throw new Error('useNutrition requires loaded lists.');
  return {
    catalog,
    index,
    foodById: (id: string) => foods.get(id),
    favorites: lists.favorites,
    favoriteSet: new Set(lists.favorites),
    recent: lists.recent,
    saveFailed: lists.saveFailed,
    ...actions,
  };
}
