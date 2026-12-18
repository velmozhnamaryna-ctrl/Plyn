import { useLocalSearchParams } from 'expo-router';
import { SlidersHorizontal } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ChipGroup } from '@/components/health/ChipGroup';
import { FoodList } from '@/components/nutrition/FoodList';
import { ResearchBanner } from '@/components/nutrition/ResearchBanner';
import { AppText, Button, Chip, EmptyState, Screen, TextField } from '@/components/ui';
import { activeFilterCount, applyFilters, NO_FILTERS, searchFoods, type FoodFilters } from '@/domain/foodSearch';
import { uk } from '@/i18n/uk';
import { useNutrition } from '@/providers/NutritionProvider';
import { colors, spacing } from '@/theme';
import { FOOD_CATEGORIES, INDICATORS, PREPARATIONS, isFoodCategory } from '@/types/food';

const n = uk.nutrition;
const c = n.catalog;

const toggle = <T,>(list: T[], value: T) => (list.includes(value) ? list.filter((v) => v !== value) : [...list, value]);

/** Search and filters over the whole catalogue (offline). */
export default function CatalogScreen() {
  const params = useLocalSearchParams<{ q?: string; category?: string }>();
  // A new search from the home screen starts from its own parameters.
  return <Catalog key={`${params.q ?? ''}|${params.category ?? ''}`} initialQuery={params.q ?? ''} initialCategory={params.category} />;
}

function Catalog({ initialQuery, initialCategory }: { initialQuery: string; initialCategory?: string }) {
  const { catalog, index, favoriteSet } = useNutrition();
  const [query, setQuery] = useState(initialQuery);
  const [filters, setFilters] = useState<FoodFilters>(() => ({
    ...NO_FILTERS,
    categories: initialCategory && isFoodCategory(initialCategory) ? [initialCategory] : [],
  }));
  const [showFilters, setShowFilters] = useState(false);

  const results = useMemo(() => applyFilters(searchFoods(index, query), filters, favoriteSet), [index, query, filters, favoriteSet]);
  const presentForms = PREPARATIONS.filter((p) => catalog.foods.some((f) => f.preparation === p));
  const presentCategories = FOOD_CATEGORIES.filter((cat) => catalog.foods.some((f) => f.category === cat));
  const active = activeFilterCount(filters);

  return (
    <Screen edges={[]}>
      <View style={styles.stack}>
        <ResearchBanner catalog={catalog} />
        <TextField
          label={n.searchLabel}
          hint={n.searchHint}
          value={query}
          onChangeText={setQuery}
          returnKeyType="search"
          autoCorrect={false}
          clearButtonMode="while-editing"
        />
        <View style={styles.row}>
          <Button
            label={showFilters ? c.hideFilters : active > 0 ? c.filtersActive(active) : c.filters}
            variant="secondary"
            icon={<SlidersHorizontal size={18} color={colors.primary} />}
            accessibilityState={{ expanded: showFilters }}
            onPress={() => setShowFilters((s) => !s)}
          />
          {active > 0 ? <Button label={c.clearFilters} variant="ghost" onPress={() => setFilters(NO_FILTERS)} /> : null}
        </View>

        {showFilters ? (
          <View style={styles.filters}>
            <ChipGroup
              label={c.category}
              options={presentCategories.map((value) => ({
                value,
                label: n.categories[value],
              }))}
              isSelected={(v) => filters.categories.includes(v)}
              onToggle={(v) =>
                setFilters((f) => ({
                  ...f,
                  categories: toggle(f.categories, v),
                }))
              }
            />
            <ChipGroup
              label={c.preparation}
              options={presentForms.map((value) => ({
                value,
                label: n.preparations[value],
              }))}
              isSelected={(v) => filters.preparations.includes(v)}
              onToggle={(v) =>
                setFilters((f) => ({
                  ...f,
                  preparations: toggle(f.preparations, v),
                }))
              }
            />
            <ChipGroup
              label={c.withData}
              hint={c.withDataHint}
              options={INDICATORS.map((value) => ({
                value,
                label: n.indicators[value],
              }))}
              isSelected={(v) => filters.withData.includes(v)}
              onToggle={(v) => setFilters((f) => ({ ...f, withData: toggle(f.withData, v) }))}
            />
            <View style={styles.chips}>
              <Chip
                label={c.favoritesOnly}
                selected={filters.favoritesOnly}
                onPress={() => setFilters((f) => ({ ...f, favoritesOnly: !f.favoritesOnly }))}
              />
            </View>
          </View>
        ) : null}

        <AppText variant="callout" color="textMuted" accessibilityLiveRegion="polite">
          {c.results(results.length)}
        </AppText>
        {results.length === 0 ? (
          <EmptyState
            title={catalog.foods.length === 0 ? n.catalogEmptyTitle : c.noResults}
            description={catalog.foods.length === 0 ? n.catalogEmptyText : c.noResultsHint}
          />
        ) : (
          <FoodList foods={results} />
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  stack: { gap: spacing.lg },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  filters: { gap: spacing.lg },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
