import { router } from 'expo-router';
import { Plus } from 'lucide-react-native';
import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText, Button, Card } from '@/components/ui';
import { sortEntries, totalMl } from '@/domain/water';
import { uk } from '@/i18n/uk';
import { useCare } from '@/providers/CareProvider';
import { colors, spacing } from '@/theme';
import type { LocalDate, WaterLog } from '@/types/care';

import { volume } from './format';
import { UndoBar } from './UndoBar';
import { WaterEntryRow } from './WaterEntryRow';

const t = uk.care.water;

/** Records of one day, editable; also lets the user mark a day without fluid. */
export function WaterDayView({ date }: { date: LocalDate }) {
  const { loadWater, addWater, undoWater, waterVersion, beverages, lastWaterAction, now } = useCare();
  const [entries, setEntries] = useState<WaterLog[] | null>(null);

  const load = useCallback(() => loadWater(date, date).then(sortEntries), [date, loadWater]);
  useEffect(() => {
    let active = true;
    load()
      .then((list) => active && setEntries(list))
      .catch(() => active && setEntries([]));
    return () => {
      active = false;
    };
  }, [load, waterVersion]);

  const current = now();
  const isFuture = date > current.date;

  async function markNoFluid() {
    try {
      await addWater({ volumeMl: 0, beverageId: null, date, time: date === current.date ? current.time : '23:59' });
    } catch {
      // saveFailed is shown on the screen.
    }
  }

  if (!entries) return null;
  const undo =
    lastWaterAction?.kind === 'added'
      ? t.undo.added(volume(lastWaterAction.log.volumeMl))
      : lastWaterAction?.kind === 'updated'
        ? t.undo.updated
        : lastWaterAction?.kind === 'deleted'
          ? t.undo.deleted
          : null;

  return (
    <Card style={styles.card}>
      <AppText variant="bodyStrong">{t.dayScreen.total(volume(totalMl(entries)))}</AppText>
      {entries.length === 0 ? (
        <AppText variant="callout" color="textMuted">
          {t.dayScreen.empty}
        </AppText>
      ) : (
        <View>
          {entries.map((log) => (
            <WaterEntryRow key={log.id} log={log} beverages={beverages} />
          ))}
        </View>
      )}
      {undo ? <UndoBar message={undo} actionLabel={t.undo.action} onUndo={() => undoWater().catch(() => undefined)} /> : null}
      {!isFuture ? (
        <View style={styles.actions}>
          <Button
            label={t.dayScreen.add}
            variant="secondary"
            icon={<Plus size={18} color={colors.text} />}
            onPress={() => router.push({ pathname: '/today/water/entry', params: { date } })}
          />
          {entries.length === 0 ? (
            <Button label={t.dayScreen.markNoFluid} variant="ghost" accessibilityHint={t.dayScreen.markNoFluidHint} onPress={markNoFluid} />
          ) : null}
        </View>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.md },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
