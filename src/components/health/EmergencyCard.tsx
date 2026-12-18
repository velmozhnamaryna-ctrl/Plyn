import { router } from 'expo-router';
import { Phone } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { AppText, Button, Card } from '@/components/ui';
import { uk } from '@/i18n/uk';
import { colors, spacing } from '@/theme';

const e = uk.myHealth.emergency;

/** Always visible; leads to the emergency page (call numbers only, no assessment). */
export function EmergencyCard() {
  return (
    <Card tone="accent" style={styles.card}>
      <View style={styles.row}>
        <Phone size={20} color={colors.text} />
        <AppText variant="bodyStrong" accessibilityRole="header" style={styles.flex}>
          {e.cardTitle}
        </AppText>
      </View>
      <AppText variant="callout">{e.cardText}</AppText>
      <Button label={e.open} variant="secondary" onPress={() => router.push('/health/emergency')} />
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  flex: { flex: 1 },
});
