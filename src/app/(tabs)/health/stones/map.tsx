import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ChipGroup } from '@/components/health/ChipGroup';
import { dateText, dimensionsText, stoneTitle } from '@/components/health/format';
import { RecordList } from '@/components/health/RecordList';
import { StoneMap } from '@/components/health/StoneMap';
import { StoneMarkerList } from '@/components/health/StoneMarkerList';
import { AppText, Notice, Screen, SectionTitle } from '@/components/ui';
import { sortByDateDesc } from '@/domain/healthRecords';
import { buildMarkers } from '@/domain/stoneMap';
import { isActiveStatus } from '@/domain/stones';
import { uk } from '@/i18n/uk';
import { useHealth } from '@/providers/HealthProvider';
import { spacing } from '@/theme';
import type { Stone, StoneMeasurement } from '@/types/health';

const h = uk.myHealth;
const m = h.map;

type View_ = 'current' | 'all' | `exam:${number}`;

/** One map entry: a stone, or a measurement from an examination. */
interface Entry {
  stone: Stone;
  measurement?: StoneMeasurement;
}

/**
 * The map for the current records, all stones, or one past examination (its
 * measurements where they were entered then, and its linked stones).
 */
export default function StoneMapScreen() {
  const { stoneId, examinationId } = useLocalSearchParams<{ stoneId?: string; examinationId?: string }>();
  const { stones, measurements, examinations } = useHealth();
  const focused = stoneId ? stones.find((s) => s.id === Number(stoneId)) : undefined;
  const [view, setView] = useState<View_>(
    examinationId ? `exam:${Number(examinationId)}` : focused && !isActiveStatus(focused.status) ? 'all' : 'current',
  );
  const exams = sortByDateDesc(examinations);
  // A deleted examination falls back to the current records.
  const exam = view.startsWith('exam:') ? examinations.find((e) => e.id === Number(view.slice(5))) : undefined;
  const effectiveView: View_ = view.startsWith('exam:') && !exam ? 'current' : view;

  let entries: Entry[];
  /** Stones linked to the examination without a measurement: their place then is unknown. */
  let linkedOnly: Stone[] = [];
  if (effectiveView === 'current') entries = stones.filter((s) => isActiveStatus(s.status)).map((stone) => ({ stone }));
  else if (effectiveView === 'all') entries = stones.map((stone) => ({ stone }));
  else {
    const examId = exam?.id;
    const fromMeasurements: Entry[] = measurements
      .filter((x) => x.examinationId === examId)
      .map((x) => {
        const linked = stones.find((s) => s.id === x.stoneId);
        // A measurement shows where the report placed it at that time.
        // Negative ids keep measurement entries apart from stone entries.
        const base: Stone = linked ?? { id: 0, composition: { types: [], unknown: false }, status: 'unknown', location: {}, updatedAt: 0 };
        const stone: Stone = { ...base, id: -x.id, location: x.location };
        return { stone, measurement: x };
      });
    const covered = new Set(fromMeasurements.map((e) => e.measurement?.stoneId));
    // Not drawn: today's card location may differ from where the stone was then.
    linkedOnly = stones.filter((s) => exam?.stoneIds.includes(s.id) && !covered.has(s.id));
    entries = fromMeasurements;
  }

  const markers = buildMarkers(entries.map((e) => e.stone));
  const entryOf = (id: number) => entries.find((e) => e.stone.id === id);
  const open = (id: number) => {
    const entry = entryOf(id);
    const target = entry?.measurement ? entry.measurement.stoneId : id;
    if (target !== undefined) router.push({ pathname: '/health/stones/[id]', params: { id: String(target) } });
    else if (entry?.measurement) router.push({ pathname: '/health/stones/measurement', params: { id: String(entry.measurement.id) } });
  };

  const options: { value: View_; label: string }[] = [
    { value: 'current', label: m.current },
    { value: 'all', label: m.all },
    ...exams.map((e) => ({ value: `exam:${e.id}` as View_, label: `${h.examinations.kinds[e.kind]}, ${dateText(e.date)}` })),
  ];

  return (
    <Screen edges={[]}>
      <View style={styles.content}>
        <ChipGroup label={m.view} options={options} isSelected={(v) => v === effectiveView} onToggle={setView} />
        <StoneMap markers={markers} onPressStone={open} historical={exam !== undefined} />
        <Notice>{m.caption}</Notice>
        <SectionTitle>{m.textList}</SectionTitle>
        {markers.length === 0 ? (
          <AppText variant="callout" color="textMuted">
            {exam ? m.examinationEmpty : h.stones.empty}
          </AppText>
        ) : (
          <StoneMarkerList
            markers={markers}
            titleOf={(mk) => {
              const measurement = entryOf(mk.stone.id)?.measurement;
              const linked = stones.find((s) => s.id === (measurement ? measurement.stoneId : mk.stone.id));
              if (!measurement) return linked ? stoneTitle(linked, stones) : '';
              const sizes = dimensionsText(measurement.dimensionsMm);
              return linked ? `${stoneTitle(linked, stones)}, ${sizes}` : m.measurementTitle(sizes);
            }}
            detailOf={(mk) => {
              const measurement = entryOf(mk.stone.id)?.measurement;
              if (measurement && measurement.stoneId === undefined) return undefined;
              return exam ? m.currentStatus(h.statuses[mk.stone.status]) : h.statuses[mk.stone.status];
            }}
            onPress={(mk) => open(mk.stone.id)}
          />
        )}
        {linkedOnly.length > 0 ? (
          <>
            <SectionTitle>{m.linkedWithoutPlace}</SectionTitle>
            <RecordList
              items={linkedOnly.map((st) => ({
                key: String(st.id),
                title: stoneTitle(st, stones),
                lines: [m.linkedWithoutPlaceHint],
                onPress: () => router.push({ pathname: '/health/stones/[id]', params: { id: String(st.id) } }),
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
});
