/**
 * The research draft of the food catalogue (repository root), used ONLY as a
 * test set. It is unreviewed and `publishable: false`; app code must never
 * import it (see src/config/__tests__/releaseGates.test.ts and ESLint).
 */
import { importFoodCatalog } from '@/domain/foodImport';
import type { FoodCatalog } from '@/types/food';

import draft from '../food-catalog-research-draft.json';

export const researchDraftJson: unknown = draft;

export function researchDraft() {
  return importFoodCatalog(structuredClone(draft), 'research-draft');
}

export const researchCatalog = (): FoodCatalog => researchDraft().catalog;
