import { router, Stack, useLocalSearchParams } from 'expo-router';
import { Plus } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { DemoModeNotice } from '@/components/DemoModeNotice';
import { dateText, locationText, measurementText, stoneTitle } from '@/components/health/format';
import { Field, RecordList } from '@/components/health/RecordList';
import { AppText, Button, Card, EmptyState, Notice, Screen, SectionTitle } from '@/components/ui';
import { sortMeasurements } from '@/domain/stones';
import { uk } from '@/i18n/uk';
import { useHealth } from '@/providers/HealthProvider';
import { colors, spacing } from '@/theme';

const h = uk.myHealth;
const t = h.examinations;
const c = t.card;

/** One examination as entered: the conclusion is the user's copy of the report. */
export default function ExaminationScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { examinations, stones, measurements } = useHealth();
  const exam = examinations.find((e) => e.id === Number(id));
  if (!exam) {
    return (
      <Screen edges={[]}>
        <EmptyState title={h.notFound} />
      </Screen>
    );
  }
  const title = exam.kindNote ? `${t.kinds[exam.kind]}: ${exam.kindNote}` : t.kinds[exam.kind];
  const linked = exam.stoneIds.map((sid) => stones.find((s) => s.id === sid)).filter((s) => s !== undefined);
  const fromExam = sortMeasurements(measurements.filter((m) => m.examinationId === exam.id));

  return (
    <Screen edges={[]}>
      <Stack.Screen options={{ title: t.kinds[exam.kind] }} />
      <View style={styles.content}>
        <DemoModeNotice compact />
        <View>
          <AppText variant="caption" color="textMuted">
            {dateText(exam.date)}
          </AppText>
          <AppText variant="heading" accessibilityRole="header">
            {title}
          </AppText>
        </View>
        <Card style={styles.card}>
          <Field label={c.facility} value={exam.facility} />
          <Field label={c.conclusion} value={exam.conclusion} />
          <Field label={c.doctorRecommendations} value={exam.doctorRecommendations} />
          <Field label={c.notes} value={exam.notes} />
          {!exam.facility && !exam.conclusion && !exam.doctorRecommendations && !exam.notes ? (
            <AppText variant="callout" color="textMuted">
              {h.notSpecified}
            </AppText>
          ) : null}
        </Card>
        <Button
          label={h.edit}
          variant="secondary"
          onPress={() => router.push({ pathname: '/health/examinations/edit', params: { id: String(exam.id) } })}
        />

        {linked.length > 0 ? (
          <>
            <SectionTitle>{c.stones}</SectionTitle>
            <RecordList
              items={linked.map((s) => ({
                key: String(s.id),
                title: stoneTitle(s, stones),
                lines: [locationText(s.location), h.statuses[s.status]],
                onPress: () => router.push({ pathname: '/health/stones/[id]', params: { id: String(s.id) } }),
              }))}
            />
          </>
        ) : null}

        <SectionTitle>{c.measurements}</SectionTitle>
        {fromExam.length > 0 ? (
          <RecordList
            items={fromExam.map((m) => {
              const stone = stones.find((s) => s.id === m.stoneId);
              return {
                key: String(m.id),
                title: measurementText(m),
                lines: [locationText(m.location), stone ? stoneTitle(stone, stones) : h.stones.unlinkedTitle],
                onPress: () => router.push({ pathname: '/health/stones/measurement', params: { id: String(m.id) } }),
              };
            })}
          />
        ) : null}
        <Button
          label={c.addMeasurement}
          variant="ghost"
          icon={<Plus size={18} color={colors.primary} />}
          onPress={() => router.push({ pathname: '/health/stones/measurement', params: { examinationId: String(exam.id) } })}
        />
        {linked.length > 0 || fromExam.length > 0 ? (
          <Button
            label={h.map.open}
            variant="ghost"
            onPress={() => router.push({ pathname: '/health/stones/map', params: { examinationId: String(exam.id) } })}
          />
        ) : null}

        <SectionTitle>{h.attachments.title}</SectionTitle>
        <Notice>{h.attachments.unavailable}</Notice>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.lg },
  card: { gap: spacing.md },
});
