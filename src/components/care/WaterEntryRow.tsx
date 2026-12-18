import { router } from 'expo-router';
import { ChevronRight } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui';
import { isNoFluidMark } from '@/domain/water';
import { uk } from '@/i18n/uk';
import { colors, spacing, touchTarget } from '@/theme';
import type { BeverageType, WaterLog } from '@/types/care';

import { beverageName, volume } from './format';

/** One fluid record; opens the edit screen. */
export function WaterEntryRow({ log, beverages }: { log: WaterLog; beverages: readonly BeverageType[] }) {
  const t = uk.care.water;
  const text = isNoFluidMark(log)
    ? t.noFluidEntry(log.time)
    : t.entry(volume(log.volumeMl), beverageName(log.beverageId, beverages), log.time);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={isNoFluidMark(log) ? text : t.editEntry(volume(log.volumeMl), log.time)}
      accessibilityHint={text}
      onPress={() => router.push({ pathname: '/today/water/entry', params: { id: String(log.id) } })}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <View style={styles.flex}>
        <AppText variant="callout">{text}</AppText>
      </View>
      <ChevronRight size={18} color={colors.textMuted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: touchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.xs,
  },
  pressed: { opacity: 0.7 },
  flex: { flex: 1 },
});
