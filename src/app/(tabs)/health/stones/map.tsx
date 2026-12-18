import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ChipGroup } from '@/components/health/ChipGroup';
import { dateText, dimensionsText, stoneTitle } from '@/components/health/format';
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

  let entries: Entry[];
  if (view === 'current') entries = stones.filter((s) => isActiveStatus(s.status)).map((stone) => ({ stone }));
  else if (view === 'all') entries = stones.map((stone) => ({ stone }));
  else {
    const examId = Number(view.slice(5));
    const exam = examinations.find((e) => e.id === examId);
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
    const linkedOnly = stones.filter((s) => exam?.stoneIds.includes(s.id) && !covered.has(s.id)).map((stone) => ({ stone }));
    entries = [...fromMeasurements, ...linkedOnly];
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
        <ChipGroup label={m.view} options={options} isSelected={(v) => v === view} onToggle={setView} />
        <StoneMap markers={markers} onPressStone={open} />
        <Notice>{m.caption}</Notice>
        <SectionTitle>{m.textList}</SectionTitle>
        {markers.length === 0 ? (
          <AppText variant="callout" color="textMuted">
            {view.startsWith('exam:') ? m.examinationEmpty : h.stones.empty}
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
              return h.statuses[mk.stone.status];
            }}
            onPress={(mk) => open(mk.stone.id)}
          />
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.lg },
});
