import { useEffect } from 'react';
import { AccessibilityInfo, StyleSheet, View } from 'react-native';

import { AppText, Button } from '@/components/ui';
import { colors, radii, spacing } from '@/theme';

interface UndoBarProps {
  message: string;
  actionLabel: string;
  onUndo: () => void;
}

/** Quiet confirmation of the last action with «Скасувати». Stays until the next action. */
export function UndoBar({ message, actionLabel, onUndo }: UndoBarProps) {
  useEffect(() => {
    AccessibilityInfo.announceForAccessibility(message);
  }, [message]);

  return (
    <View style={styles.bar} accessibilityLiveRegion="polite">
      <AppText variant="callout" style={styles.text}>
        {message}
      </AppText>
      <Button label={actionLabel} variant="ghost" onPress={onUndo} />
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingLeft: spacing.lg,
    borderRadius: radii.md,
    backgroundColor: colors.secondary,
  },
  text: { flex: 1 },
});
