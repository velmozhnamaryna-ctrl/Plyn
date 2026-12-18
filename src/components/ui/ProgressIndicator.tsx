import { StyleSheet, View } from 'react-native';

import { colors, radii, spacing } from '@/theme';

import { AppText } from './AppText';

interface ProgressIndicatorProps {
  current: number;
  total: number;
  label: string;
}

/** "Крок 2 з 6" with a segmented bar. Exposed as a progress bar to screen readers. */
export function ProgressIndicator({ current, total, label }: ProgressIndicatorProps) {
  return (
    <View
      style={styles.container}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={{ min: 1, max: total, now: current, text: label }}
    >
      <AppText variant="caption" color="textMuted" importantForAccessibility="no">
        {label}
      </AppText>
      <View style={styles.bar}>
        {Array.from({ length: total }, (_, index) => (
          <View key={index} style={[styles.segment, index < current && styles.segmentDone]} />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.xs,
  },
  bar: {
    flexDirection: 'row',
    gap: spacing.xs,
  },
  segment: {
    flex: 1,
    height: 6,
    borderRadius: radii.pill,
    backgroundColor: colors.secondary,
  },
  segmentDone: {
    backgroundColor: colors.primary,
  },
});
