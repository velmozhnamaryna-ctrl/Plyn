import { useLocalSearchParams } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Field } from '@/components/health/RecordList';
import { observationValueText, reportedNumber, reviewText, sourceLabel } from '@/components/nutrition/format';
import { ResearchBanner } from '@/components/nutrition/ResearchBanner';
import { AppText, Card, EmptyState, Notice, Screen, SectionTitle } from '@/components/ui';
import { sourceCleared } from '@/domain/foodPublication';
import { uk } from '@/i18n/uk';
import { useNutrition } from '@/providers/NutritionProvider';
import { spacing } from '@/theme';

const n = uk.nutrition;
const t = n.observation;

/** Everything known about one measurement: source, sample, basis and limits. */
export default function ObservationScreen() {
  const params = useLocalSearchParams<{ food?: string; id?: string }>();
  const { catalog, foodById } = useNutrition();
  const food = params.food ? foodById(params.food) : undefined;
  const o = food?.observations.find((x) => x.id === params.id);
  if (!food || !o) {
    return (
      <Screen edges={[]}>
        <EmptyState title={t.notFound} />
      </Screen>
    );
  }
  const source = catalog.sources.find((s) => s.id === o.sourceId);
  const range =
    o.min !== undefined && o.max !== undefined ? `${reportedNumber(o.min)}–${reportedNumber(o.max)} ${n.units[o.unit]}` : undefined;

  return (
    <Screen edges={[]}>
      <View style={styles.stack}>
        <ResearchBanner catalog={catalog} />
        <View style={styles.header}>
          <AppText variant="heading" accessibilityRole="header">
            {`${n.nutrients[o.nutrient]}: ${food.nameUk}`}
          </AppText>
          <AppText variant="callout" color="textMuted">
            {n.preparations[food.preparation]}
          </AppText>
        </View>
        <Card>
          <View style={styles.fields}>
            <Field label={t.value} value={observationValueText(o)} />
            {o.qualifier === 'not_detected' ? <Field label={t.notes} value={n.qualifiers.notDetectedNote} /> : null}
            <Field label={t.basis} value={n.bases[o.basis]} />
            {o.per100gCalculated ? <Field label={t.basis} value={t.calculatedBasis} /> : null}
            <Field label={t.sample} value={o.sampleDescription} />
            <Field label={t.sampleCount} value={o.sampleCount} />
            <Field label={t.range} value={range} />
            <Field label={t.derivation} value={o.sourceId === 'usda_fdc' ? o.derivationCode : undefined} />
            <Field label={t.notes} value={o.matchingNotes} />
            <Field label={t.review} value={reviewText(o.reviewStatus)} />
          </View>
        </Card>

        <SectionTitle>{t.source}</SectionTitle>
        <Card>
          <View style={styles.fields}>
            <Field label={t.source} value={source?.name ?? sourceLabel(source, o.sourceId)} />
            <Field label={t.record} value={o.sourceRecord} />
            <Field label={t.reference} value={o.primaryReference} />
            <Field label={t.version} value={source?.version} />
            <Field label={t.accessed} value={source?.accessDate} />
            <Field label={t.license} value={source?.license} />
            <Field label={t.reuse} value={source ? (sourceCleared(source) ? n.reuseCleared : n.reusePending) : undefined} />
            <Field label="URL" value={source?.url} />
          </View>
        </Card>
        <Notice>{t.limits}</Notice>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  stack: { gap: spacing.lg },
  header: { gap: spacing.xs },
  fields: { gap: spacing.md },
});
