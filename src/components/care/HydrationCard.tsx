import { router } from 'expo-router';
import { Droplets, History, Plus, SlidersHorizontal } from 'lucide-react-native';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { AppText, Button, Card, Chip } from '@/components/ui';
import { totalMl, waterProgress } from '@/domain/water';
import { uk } from '@/i18n/uk';
import { useReadyData } from '@/providers/AppDataProvider';
import { useCare } from '@/providers/CareProvider';
import { colors, spacing } from '@/theme';

import { CardHeader } from './CardHeader';
import { beverageName, volume } from './format';
import { UndoBar } from './UndoBar';
import { WaterDrop } from './WaterDrop';
import { WaterEntryRow } from './WaterEntryRow';

const t = uk.care.water;

/** The main card of «Сьогодні» when the fluid tracker is on. */
export function HydrationCard() {
  const { profile } = useReadyData();
  const { todayWater, beverages, dashboard, lastWaterAction, addWater, undoWater } = useCare();
  const [beverage, setBeverage] = useState(dashboard.defaultBeverage);
  const [busy, setBusy] = useState(false);

  const target = profile.context.fluidTargetMl;
  const total = totalMl(todayWater);
  const progress = waterProgress(total, target);

  async function quickAdd(volumeMl: number) {
    setBusy(true);
    try {
      await addWater({ volumeMl, beverageId: beverage });
    } catch {
      // saveFailed is shown on the screen.
    } finally {
      setBusy(false);
    }
  }

  const undoMessage =
    lastWaterAction?.kind === 'added'
      ? t.undo.added(volume(lastWaterAction.log.volumeMl))
      : lastWaterAction?.kind === 'updated'
        ? t.undo.updated
        : lastWaterAction?.kind === 'deleted'
          ? t.undo.deleted
          : null;

  return (
    <Card style={styles.card}>
      <CardHeader icon={<Droplets size={20} color={colors.primary} />} title={t.title} />

      <WaterDrop
        fill={progress?.fill ?? null}
        value={volume(total)}
        unit={uk.care.ml('').trim()}
        caption={progress ? t.percent(progress.percent) : undefined}
        accessibilityLabel={t.dropLabel(volume(total), progress?.percent)}
      />

      <View style={styles.centered}>
        <AppText variant="callout" align="center">
          {target !== undefined ? t.ofTarget(volume(target)) : t.drankToday}
        </AppText>
        {progress?.reached ? (
          <AppText variant="callout" color="primary" align="center">
            {t.reached}
          </AppText>
        ) : null}
        {target === undefined ? (
          <AppText variant="caption" color="textMuted" align="center">
            {t.noTarget}
          </AppText>
        ) : null}
      </View>

      <View>
        <AppText variant="label" style={styles.label}>
          {t.beverage}
        </AppText>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
          {beverages.map((b) => (
            <Chip key={b.id} label={beverageName(b.id, beverages)} selected={beverage === b.id} onPress={() => setBeverage(b.id)} />
          ))}
        </ScrollView>
      </View>

      <View style={styles.quick}>
        {dashboard.quickVolumes.map((ml) => (
          <View key={ml} style={styles.quickItem}>
            <Button
              label={t.quickAdd(volume(ml))}
              accessibilityLabel={t.quickAddLabel(volume(ml), beverageName(beverage, beverages))}
              onPress={() => quickAdd(ml)}
              disabled={busy}
              fullWidth
            />
          </View>
        ))}
      </View>

      {undoMessage ? <UndoBar message={undoMessage} actionLabel={t.undo.action} onUndo={() => undoWater().catch(() => undefined)} /> : null}

      <View style={styles.actions}>
        <Button
          label={t.custom}
          variant="secondary"
          icon={<Plus size={18} color={colors.text} />}
          onPress={() => router.push({ pathname: '/today/water/entry', params: { beverage } })}
        />
        <Button label={t.history} variant="ghost" icon={<History size={18} color={colors.primary} />} onPress={() => router.push('/today/water')} />
        <Button
          label={t.quickSettings}
          variant="ghost"
          icon={<SlidersHorizontal size={18} color={colors.primary} />}
          onPress={() => router.push('/today/water/quick')}
        />
      </View>

      <View>
        <AppText variant="label">{t.todayEntries}</AppText>
        {todayWater.length === 0 ? (
          <AppText variant="callout" color="textMuted">
            {t.empty}
          </AppText>
        ) : (
          [...todayWater].reverse().map((log) => <WaterEntryRow key={log.id} log={log} beverages={beverages} />)
        )}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.lg },
  centered: { gap: spacing.xs, alignItems: 'center' },
  label: { marginBottom: spacing.sm },
  chips: { gap: spacing.sm, paddingRight: spacing.lg },
  quick: { flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap' },
  quickItem: { flexGrow: 1, flexBasis: 72 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
