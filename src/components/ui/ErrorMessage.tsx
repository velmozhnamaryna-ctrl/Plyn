import { useEffect } from 'react';
import { AccessibilityInfo, StyleSheet, View } from 'react-native';
import { CircleAlert } from 'lucide-react-native';

import { colors, radii, spacing } from '@/theme';

import { AppText } from './AppText';
import { Button } from './Button';

interface ErrorMessageProps {
  title?: string;
  message: string;
  retryLabel?: string;
  onRetry?: () => void;
}

/**
 * Announced to screen readers as soon as it appears (live region on Android,
 * explicit announcement for VoiceOver).
 */
export function ErrorMessage({ title, message, retryLabel, onRetry }: ErrorMessageProps) {
  useEffect(() => {
    AccessibilityInfo.announceForAccessibility(title ? `${title}. ${message}` : message);
  }, [title, message]);

  return (
    <View style={styles.container} accessibilityRole="alert" accessibilityLiveRegion="assertive">
      <View style={styles.row}>
        <CircleAlert size={22} color={colors.danger} />
        <View style={styles.texts}>
          {title ? <AppText variant="bodyStrong" color="danger">{title}</AppText> : null}
          <AppText variant="callout">{message}</AppText>
        </View>
      </View>
      {onRetry && retryLabel ? <Button label={retryLabel} variant="danger" onPress={onRetry} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radii.lg,
    backgroundColor: colors.dangerSurface,
    borderWidth: 1,
    borderColor: colors.danger,
  },
  row: {
    flexDirection: 'row',
    gap: spacing.md,
    alignItems: 'flex-start',
  },
  texts: {
    flex: 1,
    gap: spacing.xxs,
  },
});
