import { router } from 'expo-router';
import { ChevronRight, Salad, Search } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { DemoModeNotice } from '@/components/DemoModeNotice';
import { RecordList } from '@/components/health/RecordList';
import { FoodList } from '@/components/nutrition/FoodList';
import { ResearchBanner } from '@/components/nutrition/ResearchBanner';
import {
  AppText,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  ErrorMessage,
  Notice,
  Screen,
  ScreenHeader,
  SectionTitle,
  TextField,
} from '@/components/ui';
import { uk } from '@/i18n/uk';
import { useNutrition } from '@/providers/NutritionProvider';
import { colors, spacing, touchTarget } from '@/theme';
import { FOOD_CATEGORIES } from '@/types/food';

const n = uk.nutrition;
const RECENT_ON_HOME = 5;

/** «Харчування»: search, categories, saved and recently viewed foods. */
export default function NutritionHomeScreen() {
  const nutrition = useNutrition();
  const { catalog, foodById } = nutrition;
  const [query, setQuery] = useState('');
  const [confirmClear, setConfirmClear] = useState(false);
  const [clearing, setClearing] = useState(false);

  const isEmpty = catalog.foods.length === 0;
  const categories = FOOD_CATEGORIES.map((c) => ({
    category: c,
    count: catalog.foods.filter((f) => f.category === c).length,
  })).filter((c) => c.count > 0);
  const recent = nutrition.recent
    .map(foodById)
    .filter((f) => f !== undefined)
    .slice(0, RECENT_ON_HOME);

  const search = () =>
    router.push({
      pathname: '/nutrition/catalog',
      params: query.trim() ? { q: query.trim() } : {},
    });

  async function clearRecent() {
    setClearing(true);
    try {
      await nutrition.clearRecent();
      setConfirmClear(false);
    } catch {
      setConfirmClear(false);
    } finally {
      setClearing(false);
    }
  }

  return (
    <Screen>
      <ScreenHeader title={n.title} subtitle={n.intro} />
      <View style={styles.stack}>
        <DemoModeNotice compact />
        <ResearchBanner catalog={catalog} />
        {nutrition.saveFailed ? <ErrorMessage message={n.saveError} /> : null}

        {isEmpty ? (
          <EmptyState
            title={n.catalogEmptyTitle}
            description={n.catalogEmptyText}
            icon={<Salad size={32} color={colors.primary} strokeWidth={1.75} />}
          />
        ) : (
          <>
            <TextField
              label={n.searchLabel}
              hint={n.searchHint}
              value={query}
              onChangeText={setQuery}
              returnKeyType="search"
              onSubmitEditing={search}
              autoCorrect={false}
            />
            <Button label={n.search} icon={<Search size={18} color={colors.onPrimary} />} onPress={search} />

            <SectionTitle>{n.categoriesTitle}</SectionTitle>
            <Card padded={false}>
              {categories.map(({ category, count }, index) => (
                <Pressable
                  key={category}
                  accessibilityRole="button"
                  accessibilityLabel={`${n.categories[category]}, ${n.catalog.results(count).toLowerCase()}`}
                  onPress={() =>
                    router.push({
                      pathname: '/nutrition/catalog',
                      params: { category },
                    })
                  }
                  style={({ pressed }) => [styles.row, index > 0 && styles.separator, pressed && styles.pressed]}
                >
                  <AppText variant="bodyStrong" style={styles.flex}>
                    {n.categories[category]}
                  </AppText>
                  <AppText variant="callout" color="textMuted">
                    {count}
                  </AppText>
                  <ChevronRight size={18} color={colors.textMuted} />
                </Pressable>
              ))}
            </Card>
            <Button label={n.allFoods} variant="secondary" onPress={() => router.push('/nutrition/catalog')} />
          </>
        )}

        <SectionTitle>{n.favoritesTitle}</SectionTitle>
        {nutrition.favorites.length === 0 ? (
          <AppText variant="callout" color="textMuted">
            {n.favoritesEmpty}
          </AppText>
        ) : (
          <FavoriteList />
        )}

        {isEmpty ? null : (
          <>
            <SectionTitle>{n.recentTitle}</SectionTitle>
            {recent.length === 0 ? (
              <AppText variant="callout" color="textMuted">
                {n.recentEmpty}
              </AppText>
            ) : (
              <>
                <FoodList foods={recent} />
                <Button label={n.clearRecent} variant="ghost" onPress={() => setConfirmClear(true)} />
              </>
            )}
          </>
        )}

        <Notice>{n.safetyNote}</Notice>
        <Button label={n.aboutData} variant="ghost" onPress={() => router.push('/nutrition/sources')} />
      </View>
      <ConfirmDialog
        visible={confirmClear}
        title={n.clearRecentTitle}
        message={n.clearRecentMessage}
        confirmLabel={n.clear}
        loading={clearing}
        onConfirm={clearRecent}
        onCancel={() => setConfirmClear(false)}
      />
    </Screen>
  );
}

/** Saved foods; a food no longer in the catalogue stays listed as unavailable. */
function FavoriteList() {
  const nutrition = useNutrition();
  const available = nutrition.favorites.map(nutrition.foodById).filter((f) => f !== undefined);
  const missing = nutrition.favorites.filter((id) => !nutrition.foodById(id));
  return (
    <>
      {available.length > 0 ? <FoodList foods={available} /> : null}
      {missing.length > 0 ? (
        <RecordList
          items={missing.map((id) => ({
            key: id,
            title: n.unavailable,
            lines: [n.unavailableHint],
            accessory: (
              <Button label={n.removeFavorite} variant="ghost" onPress={() => nutrition.setFavorite(id, false).catch(() => undefined)} />
            ),
          }))}
        />
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  stack: { gap: spacing.lg },
  row: {
    minHeight: touchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  separator: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  pressed: { backgroundColor: colors.secondary },
  flex: { flex: 1 },
});
