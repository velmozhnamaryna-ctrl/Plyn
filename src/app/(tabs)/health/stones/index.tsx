import { router } from 'expo-router';
import { Plus } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { DemoModeNotice } from '@/components/DemoModeNotice';
import { locationText, measurementText, stoneTitle } from '@/components/health/format';
import { RecordList } from '@/components/health/RecordList';
import { StoneMap } from '@/components/health/StoneMap';
import { StoneMarkerList } from '@/components/health/StoneMarkerList';
import { AppText, Button, Notice, Screen, SectionTitle } from '@/components/ui';
import { buildMarkers } from '@/domain/stoneMap';
import { latestMeasurement, sortMeasurements } from '@/domain/stones';
import { uk } from '@/i18n/uk';
import { useHealth } from '@/providers/HealthProvider';
import { colors, spacing } from '@/theme';

const h = uk.myHealth;
const t = h.stones;

/** All stone cards on the schematic map and as a numbered list. */
export default function StonesScreen() {
  const { stones, measurements } = useHealth();
  const markers = buildMarkers(stones);
  const unlinked = sortMeasurements(measurements.filter((m) => m.stoneId === undefined));
  const openStone = (id: number) => router.push({ pathname: '/health/stones/[id]', params: { id: String(id) } });

  return (
    <Screen edges={[]}>
      <View style={styles.content}>
        <DemoModeNotice compact />
        <View style={styles.actions}>
          <Button label={t.add} icon={<Plus size={18} color={colors.onPrimary} />} onPress={() => router.push('/health/stones/edit')} />
          <Button label={t.addMeasurement} variant="secondary" onPress={() => router.push('/health/stones/measurement')} />
        </View>

        {stones.length === 0 ? (
          <AppText variant="callout" color="textMuted">
            {t.empty}
          </AppText>
        ) : (
          <>
            <StoneMap markers={markers} onPressStone={openStone} />
            <Notice>{h.map.caption}</Notice>
            <SectionTitle>{h.map.textList}</SectionTitle>
            <StoneMarkerList
              markers={markers}
              titleOf={(mk) => stoneTitle(mk.stone, stones)}
              detailOf={(mk) => {
                const latest = latestMeasurement(mk.stone.id, measurements);
                return `${h.statuses[mk.stone.status]}. ${latest ? t.lastMeasurement(measurementText(latest)) : t.noMeasurement}`;
              }}
              onPress={(mk) => openStone(mk.stone.id)}
            />
            <Button label={h.map.examinationsTitle} variant="ghost" onPress={() => router.push('/health/stones/map')} />
          </>
        )}

        {unlinked.length > 0 ? (
          <>
            <SectionTitle>{t.unlinkedTitle}</SectionTitle>
            <AppText variant="caption" color="textMuted">
              {t.unlinkedHint}
            </AppText>
            <RecordList
              items={unlinked.map((m) => ({
                key: String(m.id),
                title: measurementText(m),
                lines: [locationText(m.location)],
                onPress: () => router.push({ pathname: '/health/stones/measurement', params: { id: String(m.id) } }),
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
  actions: { gap: spacing.sm },
});
