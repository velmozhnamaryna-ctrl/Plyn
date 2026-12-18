import { StyleSheet, View } from 'react-native';

import { doseText, frequencyText } from '@/components/care/format';
import { DemoModeNotice } from '@/components/DemoModeNotice';
import { dateText, labValueText, locationText, measurementText, stoneTitle } from '@/components/health/format';
import { RecordList, type RecordItem } from '@/components/health/RecordList';
import { AppText, Notice, Screen, SectionTitle } from '@/components/ui';
import { sortByDateDesc } from '@/domain/healthRecords';
import { resultsOf } from '@/domain/labs';
import { addDays } from '@/domain/localDate';
import { isActiveOn } from '@/domain/medications';
import { latestMeasurement } from '@/domain/stones';
import { uk } from '@/i18n/uk';
import { useReadyData } from '@/providers/AppDataProvider';
import { useCare } from '@/providers/CareProvider';
import { useHealth } from '@/providers/HealthProvider';
import { spacing } from '@/theme';

const h = uk.myHealth;
const s = h.summary;

function Section({ title, items }: { title: string; items: RecordItem[] }) {
  return (
    <View>
      <SectionTitle>{title}</SectionTitle>
      {items.length === 0 ? (
        <AppText variant="callout" color="textMuted">
          {s.none}
        </AppText>
      ) : (
        <RecordList items={items} />
      )}
    </View>
  );
}

/**
 * A read-only overview to show at a visit: the user's own records, without
 * any conclusions. Counts and the highest entered pain are plain facts.
 */
export default function SummaryScreen() {
  const { profile } = useReadyData();
  const { medications, today } = useCare();
  const { stones, measurements, examinations, indicators, labResults, symptoms, procedures } = useHealth();

  const composition = profile.history.composition;
  const compositionText = composition.unknown
    ? h.common.unknown
    : composition.types.map((type) => uk.options.stoneTypes[type]).join(', ');
  const from = addDays(today, -29);
  const recentSymptoms = symptoms.filter((e) => e.date >= from && e.date <= today);
  const pains = recentSymptoms.map((e) => e.pain).filter((p): p is number => p !== undefined);
  const latestResults = indicators
    .map((i) => ({ indicator: i, result: resultsOf(i.id, labResults)[0] }))
    .filter((x) => x.result !== undefined);

  return (
    <Screen edges={[]}>
      <View style={styles.content}>
        <DemoModeNotice compact />
        <AppText variant="callout" color="textMuted">
          {s.intro}
        </AppText>

        <Section
          title={s.stones}
          items={stones.map((st) => {
            const latest = latestMeasurement(st.id, measurements);
            return {
              key: String(st.id),
              title: stoneTitle(st, stones),
              lines: [locationText(st.location), h.statuses[st.status], latest ? h.stones.lastMeasurement(measurementText(latest)) : undefined],
            };
          })}
        />
        {compositionText ? (
          <View>
            <SectionTitle>{s.composition}</SectionTitle>
            <AppText variant="body">{compositionText}</AppText>
          </View>
        ) : null}
        <Section
          title={s.examinations}
          items={sortByDateDesc(examinations)
            .slice(0, 5)
            .map((e) => ({
              key: String(e.id),
              overline: dateText(e.date),
              title: e.kindNote ? `${h.examinations.kinds[e.kind]}: ${e.kindNote}` : h.examinations.kinds[e.kind],
              lines: [e.conclusion, e.doctorRecommendations],
            }))}
        />
        <Section
          title={s.labs}
          items={latestResults.map(({ indicator, result }) => ({
            key: String(indicator.id),
            overline: result ? dateText(result.date) : undefined,
            title: `${indicator.name}: ${result ? labValueText(result) : ''}`,
            lines: [result?.referenceRange ? h.labs.reference(result.referenceRange) : undefined],
          }))}
        />
        <View>
          <SectionTitle>{s.symptoms}</SectionTitle>
          <AppText variant="body">{s.symptomsCount(recentSymptoms.length)}</AppText>
          {pains.length > 0 ? <AppText variant="body">{s.maxPain(Math.max(...pains))}</AppText> : null}
        </View>
        <Section
          title={s.procedures}
          items={sortByDateDesc(procedures).map((p) => ({
            key: String(p.id),
            overline: dateText(p.date),
            title: p.kindNote ? `${h.treatment.kinds[p.kind]}: ${p.kindNote}` : h.treatment.kinds[p.kind],
            lines: [p.result],
          }))}
        />
        <Section
          title={s.medications}
          items={medications
            .filter((m) => isActiveOn(m, today))
            .map((m) => ({ key: String(m.id), title: m.name, lines: [doseText(m), frequencyText(m)] }))}
        />
        <Notice>{h.dataNote}</Notice>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.md },
});
