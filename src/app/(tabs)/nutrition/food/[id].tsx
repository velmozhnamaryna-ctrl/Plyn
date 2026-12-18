import { router, Stack, useLocalSearchParams } from 'expo-router';
import { Bookmark, BookmarkCheck } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ChipGroup } from '@/components/health/ChipGroup';
import { Field, RecordList } from '@/components/health/RecordList';
import { FoodList } from '@/components/nutrition/FoodList';
import {
  calculatedNumber,
  foodSubtitle,
  observationValueText,
  reportedNumber,
  reviewText,
  sourceLabel,
} from '@/components/nutrition/format';
import { ResearchBanner } from '@/components/nutrition/ResearchBanner';
import { AppText, Button, Card, EmptyState, ErrorMessage, Notice, Screen, SectionTitle, TextField } from '@/components/ui';
import { MAX_PORTION_G, parsePortionGrams, portionValue } from '@/domain/foodPortion';
import { variantsOf } from '@/domain/foodSearch';
import { uk } from '@/i18n/uk';
import { useNutrition } from '@/providers/NutritionProvider';
import { colors, spacing } from '@/theme';
import { INDICATOR_NUTRIENTS, INDICATORS, type Food, type Indicator, type NutrientCode, type NutrientObservation } from '@/types/food';

const n = uk.nutrition;
const f = n.food;

/** One food in one form: its values by indicator, with sources and limits. */
export default function FoodScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const nutrition = useNutrition();
  const food = id ? nutrition.foodById(id) : undefined;
  const { markViewed } = nutrition;

  // Remember the view (the list of recent foods); a failure is not shown as an error here.
  useEffect(() => {
    if (food) markViewed(food.id).catch(() => undefined);
    // Once per opened food.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [food?.id]);

  if (!food) {
    return (
      <Screen edges={[]}>
        <EmptyState title={f.notFoundTitle} description={f.notFoundText} />
      </Screen>
    );
  }
  return <FoodCard key={food.id} food={food} />;
}

function FoodCard({ food }: { food: Food }) {
  const nutrition = useNutrition();
  const saved = nutrition.favoriteSet.has(food.id);
  const [portionText, setPortionText] = useState('');
  const [saving, setSaving] = useState(false);
  const portion = parsePortionGrams(portionText);
  const grams = portion.grams;
  const portionError =
    portion.error === 'too-large'
      ? f.portionErrors['too-large'](MAX_PORTION_G)
      : portion.error
        ? f.portionErrors[portion.error]
        : undefined;
  const hasNumbers = food.observations.some((o) => o.per100g !== null);
  const variants = variantsOf(nutrition.catalog.foods, food);

  async function toggleSaved() {
    setSaving(true);
    try {
      await nutrition.setFavorite(food.id, !saved);
    } catch {
      // saveFailed is shown below
    } finally {
      setSaving(false);
    }
  }

  return (
    <Screen edges={[]}>
      <Stack.Screen options={{ title: food.nameUk }} />
      <View style={styles.stack}>
        <ResearchBanner catalog={nutrition.catalog} />
        <View style={styles.header}>
          <AppText variant="heading" accessibilityRole="header">
            {food.nameUk}
          </AppText>
          <AppText variant="callout" color="textMuted">
            {foodSubtitle(food)}
          </AppText>
          {food.preparationDerived && food.preparation !== 'unspecified' ? (
            <AppText variant="caption" color="textMuted">
              {f.formDerived}
            </AppText>
          ) : null}
        </View>
        <Button
          label={saved ? f.saved : f.save}
          variant="secondary"
          loading={saving}
          accessibilityState={{ selected: saved }}
          icon={saved ? <BookmarkCheck size={18} color={colors.primary} /> : <Bookmark size={18} color={colors.primary} />}
          onPress={toggleSaved}
        />
        {nutrition.saveFailed ? <ErrorMessage message={n.saveError} /> : null}

        {food.recipeRequired ? <Notice>{f.recipeRequired}</Notice> : null}
        {food.matchStatus === 'unmatched' ? <Notice>{[f.unmatched, food.unmatchedReason].filter(Boolean).join(' ')}</Notice> : null}

        {hasNumbers ? (
          <Card>
            <View style={styles.portion}>
              <AppText variant="bodyStrong">{f.portionTitle}</AppText>
              {food.portions.length > 0 ? (
                <ChipGroup
                  label={f.portionLabel}
                  options={food.portions.map((p) => ({
                    value: String(p.weightG),
                    label: f.portionSource(p.labelUk, reportedNumber(p.weightG)),
                  }))}
                  isSelected={(v) => v === portionText}
                  onToggle={(v) => setPortionText(v === portionText ? '' : v)}
                />
              ) : null}
              <TextField
                label={f.portionLabel}
                hint={food.category === 'beverages' ? `${f.portionHint} ${f.portionLiquidHint}` : f.portionHint}
                value={portionText}
                onChangeText={setPortionText}
                keyboardType="decimal-pad"
                error={portionError}
              />
            </View>
          </Card>
        ) : null}

        {INDICATORS.map((indicator) => (
          <IndicatorSection key={indicator} food={food} indicator={indicator} grams={grams} />
        ))}
        <AppText variant="caption" color="textMuted">
          {f.separateNote}
        </AppText>

        {food.sourceRefs.length > 0 ? (
          <>
            <SectionTitle>{f.matchTitle}</SectionTitle>
            <Card>
              <View style={styles.fields}>
                <Field label={n.observation.review} value={reviewText(food.reviewStatus)} />
                <Field label={f.matchTitle} value={f.matchStatuses[food.matchStatus] ?? food.matchStatus} />
                {food.sourceRefs.map((ref, i) => (
                  <View key={i} style={styles.fields}>
                    <Field
                      label={sourceLabel(
                        nutrition.catalog.sources.find((s) => s.id === ref.sourceId),
                        ref.sourceId,
                      )}
                      value={ref.originalName ? f.sourceRecord(ref.originalName) : undefined}
                    />
                    <Field label={n.observation.notes} value={ref.matchingNotes} />
                  </View>
                ))}
              </View>
            </Card>
          </>
        ) : null}

        {variants.length > 0 ? (
          <>
            <SectionTitle>{f.variants}</SectionTitle>
            <AppText variant="callout" color="textMuted">
              {f.variantsNote}
            </AppText>
            <FoodList foods={variants} />
          </>
        ) : null}

        <Notice>{n.observation.limits}</Notice>
        <Button label={n.aboutData} variant="ghost" onPress={() => router.push('/nutrition/sources')} />
      </View>
    </Screen>
  );
}

function IndicatorSection({ food, indicator, grams }: { food: Food; indicator: Indicator; grams: number | undefined }) {
  const codes = INDICATOR_NUTRIENTS[indicator];
  const note = (n.indicatorNotes as Partial<Record<Indicator, string>>)[indicator];
  return (
    <View style={styles.section}>
      <SectionTitle>{n.indicators[indicator]}</SectionTitle>
      {note ? (
        <AppText variant="caption" color="textMuted">
          {note}
        </AppText>
      ) : null}
      {codes.map((code) => (
        <NutrientObservations key={code} food={food} code={code} grams={grams} showName={codes.length > 1} />
      ))}
    </View>
  );
}

function NutrientObservations({
  food,
  code,
  grams,
  showName,
}: {
  food: Food;
  code: NutrientCode;
  grams: number | undefined;
  showName: boolean;
}) {
  const { catalog } = useNutrition();
  const observations = food.observations.filter((o) => o.nutrient === code);
  const name = n.nutrients[code];
  return (
    <View style={styles.section}>
      {showName ? <AppText variant="bodyStrong">{name}</AppText> : null}
      {observations.length === 0 ? (
        <View accessible accessibilityLabel={`${name}: ${f.noData}`}>
          <AppText variant="callout" color="textMuted">
            {f.noData}
          </AppText>
        </View>
      ) : (
        <>
          {observations.length > 1 ? (
            <AppText variant="caption" color="textMuted">
              {f.measurements(observations.length)}
            </AppText>
          ) : null}
          <RecordList
            items={observations.map((o) => ({
              key: o.id,
              overline: `${name} · ${sourceLabel(
                catalog.sources.find((s) => s.id === o.sourceId),
                o.sourceId,
              )}`,
              title: observationValueText(o),
              lines: [
                portionLine(o, grams),
                o.sampleDescription,
                o.qualifier === 'not_detected' ? n.qualifiers.notDetectedNote : undefined,
                reviewText(o.reviewStatus),
              ],
              onPress: () =>
                router.push({
                  pathname: '/nutrition/observation',
                  params: { food: food.id, id: o.id },
                }),
            }))}
          />
        </>
      )}
    </View>
  );
}

function portionLine(o: NutrientObservation, grams: number | undefined): string | undefined {
  if (grams === undefined) return undefined;
  const value = portionValue(o, grams);
  if (value === null) return f.notScalable;
  return f.portionValue(calculatedNumber(value), n.units[o.unit], reportedNumber(grams));
}

const styles = StyleSheet.create({
  stack: { gap: spacing.lg },
  header: { gap: spacing.xs },
  portion: { gap: spacing.md },
  section: { gap: spacing.sm },
  fields: { gap: spacing.md },
});
