import { ChevronRight } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText, Card } from '@/components/ui';
import { colors, spacing, touchTarget } from '@/theme';

export interface RecordItem {
  key: string;
  /** Small line above the title (usually the date). */
  overline?: string;
  title: string;
  lines?: (string | undefined)[];
  onPress?: () => void;
  /** Extra content on the right, e.g. an action button. */
  accessory?: ReactNode;
}

/** Records in one card with separators; each row opens its record. */
export function RecordList({ items }: { items: RecordItem[] }) {
  return (
    <Card padded={false}>
      {items.map((item, index) => {
        const lines = (item.lines ?? []).filter((l): l is string => Boolean(l));
        const content = (
          <>
            <View style={styles.texts}>
              {item.overline ? (
                <AppText variant="caption" color="textMuted">
                  {item.overline}
                </AppText>
              ) : null}
              <AppText variant="bodyStrong">{item.title}</AppText>
              {lines.map((line, i) => (
                <AppText key={i} variant="callout" color="textMuted">
                  {line}
                </AppText>
              ))}
            </View>
            {item.accessory}
            {item.onPress ? <ChevronRight size={18} color={colors.textMuted} /> : null}
          </>
        );
        const label = [item.overline, item.title, ...lines].filter(Boolean).join('. ');
        return item.onPress ? (
          <Pressable
            key={item.key}
            accessibilityRole="button"
            accessibilityLabel={label}
            onPress={item.onPress}
            style={({ pressed }) => [styles.row, index > 0 && styles.separator, pressed && styles.pressed]}
          >
            {content}
          </Pressable>
        ) : (
          <View key={item.key} style={[styles.row, index > 0 && styles.separator]} accessible={!item.accessory} accessibilityLabel={label}>
            {content}
          </View>
        );
      })}
    </Card>
  );
}

/** Label + value pair for record cards; hidden when there is no value. */
export function Field({ label, value }: { label: string; value: string | undefined }) {
  if (!value) return null;
  return (
    <View style={styles.field} accessible accessibilityLabel={`${label}: ${value}`}>
      <AppText variant="caption" color="textMuted">
        {label}
      </AppText>
      <AppText variant="body">{value}</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: touchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  separator: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  pressed: { opacity: 0.7 },
  texts: { flex: 1, gap: spacing.xxs },
  field: { gap: spacing.xxs },
});
