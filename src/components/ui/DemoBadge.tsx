import { StyleSheet, View } from 'react-native';

import { uk } from '@/i18n/uk';
import { colors, radii, spacing } from '@/theme';

import { AppText } from './AppText';

/** Marks demo content so it is never mistaken for real data. */
export function DemoBadge() {
  return (
    <View style={styles.badge}>
      <AppText variant="caption" style={styles.text}>
        {uk.demo.badge}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignSelf: 'flex-start',
    backgroundColor: colors.accent,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xxs,
  },
  text: {
    fontWeight: '600',
  },
});
