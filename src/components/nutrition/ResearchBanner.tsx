import { Notice } from '@/components/ui';
import { uk } from '@/i18n/uk';
import type { FoodCatalog } from '@/types/food';

/** Marks unreviewed research data (only ever shown in automated tests). */
export function ResearchBanner({ catalog }: { catalog: FoodCatalog }) {
  if (catalog.kind !== 'research-draft') return null;
  return (
    <Notice tone="demo" title={uk.nutrition.researchBanner.title}>
      {uk.nutrition.researchBanner.text}
    </Notice>
  );
}
