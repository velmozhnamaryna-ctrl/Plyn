import { StyleSheet, View } from 'react-native';

import { uk } from '@/i18n/uk';
import { spacing } from '@/theme';

import { AppText } from '../ui/AppText';
import { Logo } from './Logo';

interface WordmarkProps {
  logoSize?: number;
}

/** Logo + lowercase name «плин». */
export function Wordmark({ logoSize = 96 }: WordmarkProps) {
  return (
    <View style={styles.container} accessible accessibilityRole="image" accessibilityLabel={uk.app.name}>
      <Logo size={logoSize} />
      <AppText variant="display" color="text" style={styles.name}>
        {uk.app.name}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    gap: spacing.md,
  },
  name: {
    letterSpacing: 0.5,
  },
});
