/**
 * The catalogue shipped with the app (offline, no network).
 *
 * The JSON holds only data approved for publication; the publication gate
 * is applied again here, so a record added without approval stays hidden.
 * The research draft (food-catalog-research-draft.json in the repository
 * root) is test data and must never be imported by app code.
 */
import { importFoodCatalog } from '@/domain/foodImport';
import { publicSubset } from '@/domain/foodPublication';
import type { FoodCatalog } from '@/types/food';

import data from './public-catalog.json';

export const publicFoodCatalog: FoodCatalog = publicSubset(importFoodCatalog(data, 'public').catalog);
