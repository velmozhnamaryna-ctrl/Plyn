import { router, Stack, useLocalSearchParams } from 'expo-router';
import { Plus } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { DemoModeNotice } from '@/components/DemoModeNotice';
import { dateText, dimensionsText, locationText, stoneTitle } from '@/components/health/format';
import { Field, RecordList } from '@/components/health/RecordList';
import { AppText, Button, Card, EmptyState, Screen, SectionTitle } from '@/components/ui';
import { sortByDateDesc } from '@/domain/healthRecords';
import { measurementsOf } from '@/domain/stones';
import { uk } from '@/i18n/uk';
import { useHealth } from '@/providers/HealthProvider';
import { colors, spacing } from '@/theme';
import type { Stone } from '@/types/health';

const h = uk.myHealth;
const t = h.stones;
const c = t.card;

function compositionText(stone: Stone): string | undefined {
  if (stone.composition.unknown) return h.common.unknown;
  if (stone.composition.types.length === 0) return undefined;
  return stone.composition.types.map((type) => uk.options.stoneTypes[type]).join(', ');
}

/** A stone card with its measurement history, as entered. No trend is computed. */
export default function StoneCardScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { stones, measurements, examinations, procedures } = useHealth();
  const stone = stones.find((s) => s.id === Number(id));

  if (!stone) {
    return (
      <Screen edges={[]}>
        <EmptyState title={h.notFound} />
      </Screen>
    );
  }

  const title = stoneTitle(stone, stones);
  const history = measurementsOf(stone.id, measurements);
  const exams = sortByDateDesc(examinations.filter((e) => e.stoneIds.includes(stone.id)));
  const procs = sortByDateDesc(procedures.filter((p) => p.stoneIds.includes(stone.id)));
  const source = stone.composition.source
    ? [h.compositionSources[stone.composition.source], stone.composition.sourceNote].filter(Boolean).join(': ')
    : stone.composition.sourceNote;

  return (
    <Screen edges={[]}>
      <Stack.Screen options={{ title }} />
      <View style={styles.content}>
        <DemoModeNotice compact />
        <AppText variant="heading" accessibilityRole="header">
          {title}
        </AppText>
        <Card style={styles.card}>
          <Field label={c.status} value={[h.statuses[stone.status], stone.statusDate ? dateText(stone.statusDate) : undefined].filter(Boolean).join(', ')} />
          <Field label={c.location} value={locationText(stone.location)} />
          <Field label={c.detectedOn} value={dateText(stone.detectedOn)} />
          <Field label={c.composition} value={compositionText(stone) ?? h.notSpecified} />
          <Field label={c.compositionSource} value={source} />
          <Field label={c.notes} value={stone.notes} />
        </Card>
        <View style={styles.actions}>
          <Button
            label={h.edit}
            variant="secondary"
            onPress={() => router.push({ pathname: '/health/stones/edit', params: { id: String(stone.id) } })}
          />
          <Button
            label={c.showOnMap}
            variant="ghost"
            onPress={() => router.push({ pathname: '/health/stones/map', params: { stoneId: String(stone.id) } })}
          />
        </View>

        <SectionTitle>{c.history}</SectionTitle>
        <AppText variant="caption" color="textMuted">
          {c.historyHint}
        </AppText>
        {history.length === 0 ? (
          <AppText variant="callout" color="textMuted">
            {t.noMeasurement}
          </AppText>
        ) : (
          <RecordList
            items={history.map((m) => ({
              key: String(m.id),
              overline: [dateText(m.date), m.method ? h.methods[m.method] : undefined].filter(Boolean).join(' · '),
              title: dimensionsText(m.dimensionsMm),
              lines: [
                locationText(m.location),
                m.linkCertainty ? h.certaintyShort[m.linkCertainty] : undefined,
                m.note,
              ],
              onPress: () => router.push({ pathname: '/health/stones/measurement', params: { id: String(m.id) } }),
            }))}
          />
        )}
        <Button
          label={t.addMeasurement}
          variant="ghost"
          icon={<Plus size={18} color={colors.primary} />}
          onPress={() => router.push({ pathname: '/health/stones/measurement', params: { stoneId: String(stone.id) } })}
        />

        {exams.length > 0 ? (
          <>
            <SectionTitle>{c.examinations}</SectionTitle>
            <RecordList
              items={exams.map((e) => ({
                key: String(e.id),
                overline: dateText(e.date),
                title: h.examinations.kinds[e.kind],
                lines: [e.facility],
                onPress: () => router.push({ pathname: '/health/examinations/[id]', params: { id: String(e.id) } }),
              }))}
            />
          </>
        ) : null}
        {procs.length > 0 ? (
          <>
            <SectionTitle>{c.procedures}</SectionTitle>
            <RecordList
              items={procs.map((p) => ({
                key: String(p.id),
                overline: dateText(p.date),
                title: h.treatment.kinds[p.kind],
                lines: [p.kindNote, p.result],
                onPress: () => router.push({ pathname: '/health/treatment/procedure', params: { id: String(p.id) } }),
              }))}
            />
          </>
        ) : null}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.lg },
  card: { gap: spacing.md },
  actions: { gap: spacing.sm },
});
