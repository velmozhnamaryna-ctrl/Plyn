import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui';
import { colors, spacing } from '@/theme';

/** Icon + title row used by every home screen card. */
export function CardHeader({ icon, title, action }: { icon: ReactNode; title: string; action?: ReactNode }) {
  return (
    <View style={styles.header}>
      <View style={styles.icon} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
        {icon}
      </View>
      <AppText variant="bodyStrong" style={styles.flex} accessibilityRole="header">
        {title}
      </AppText>
      {action}
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  icon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.secondary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flex: { flex: 1 },
});
