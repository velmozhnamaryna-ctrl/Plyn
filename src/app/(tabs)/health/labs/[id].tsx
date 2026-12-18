import { router, Stack, useLocalSearchParams } from 'expo-router';
import { Plus } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { DemoModeNotice } from '@/components/DemoModeNotice';
import { dateText, labValueText } from '@/components/health/format';
import { LabChart } from '@/components/health/LabChart';
import { RecordList } from '@/components/health/RecordList';
import { AppText, Button, EmptyState, Notice, Screen, SectionTitle } from '@/components/ui';
import { resultsOf, seriesByUnit } from '@/domain/labs';
import { uk } from '@/i18n/uk';
import { useHealth } from '@/providers/HealthProvider';
import { colors, spacing } from '@/theme';

const h = uk.myHealth;
const t = h.labs;

/** History of one indicator; a separate chart for each unit. */
export default function IndicatorScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { indicators, labResults } = useHealth();
  const indicator = indicators.find((i) => i.id === Number(id));
  if (!indicator) {
    return (
      <Screen edges={[]}>
        <EmptyState title={h.notFound} />
      </Screen>
    );
  }
  const results = resultsOf(indicator.id, labResults);
  const series = seriesByUnit(results);
  const hasText = results.some((r) => r.value.number === undefined);

  return (
    <Screen edges={[]}>
      <Stack.Screen options={{ title: indicator.name }} />
      <View style={styles.content}>
        <DemoModeNotice compact />
        <View>
          <AppText variant="caption" color="textMuted">
            {[t.categories[indicator.category], indicator.specimen ? t.specimens[indicator.specimen] : undefined].filter(Boolean).join(' · ')}
          </AppText>
          <AppText variant="heading" accessibilityRole="header">
            {indicator.name}
          </AppText>
        </View>
        <Button
          label={t.add}
          icon={<Plus size={18} color={colors.onPrimary} />}
          onPress={() => router.push({ pathname: '/health/labs/result', params: { indicatorId: String(indicator.id) } })}
        />

        {results.length > 0 ? (
          <>
            {series.length > 1 ? <Notice>{t.unitsNote}</Notice> : null}
            {series.map((s) => (
              <View key={s.key} style={styles.chart}>
                <AppText variant="label">{t.chartTitle(s.unit, s.method)}</AppText>
                {s.points.length >= 2 ? (
                  <LabChart series={s} accessibilityLabel={t.chartLabel(indicator.name, s.unit, s.points.length, s.method)} />
                ) : (
                  <AppText variant="caption" color="textMuted">
                    {t.chartNeedsMore}
                  </AppText>
                )}
              </View>
            ))}
            {hasText ? (
              <AppText variant="caption" color="textMuted">
                {t.textValuesNote}
              </AppText>
            ) : null}
            <SectionTitle>{t.history}</SectionTitle>
            <RecordList
              items={results.map((r) => ({
                key: String(r.id),
                overline: [dateText(r.date), r.laboratory].filter(Boolean).join(' · '),
                title: labValueText(r),
                lines: [
                  r.referenceRange ? t.reference(r.referenceRange) : undefined,
                  r.method ? t.methodRow(r.method) : undefined,
                  r.doctorComment,
                  r.notes,
                ],
                onPress: () => router.push({ pathname: '/health/labs/result', params: { id: String(r.id) } }),
              }))}
            />
          </>
        ) : (
          <AppText variant="callout" color="textMuted">
            {t.noResults}
          </AppText>
        )}

        <Notice>{t.noInterpretation}</Notice>
        <Button
          label={h.edit}
          variant="ghost"
          onPress={() => router.push({ pathname: '/health/labs/indicator', params: { id: String(indicator.id) } })}
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.lg },
  chart: { gap: spacing.sm },
});
