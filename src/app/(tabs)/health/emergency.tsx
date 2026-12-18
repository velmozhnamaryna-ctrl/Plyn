import { Phone } from 'lucide-react-native';
import { useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';

import { AppText, Button, ErrorMessage, Notice, Screen } from '@/components/ui';
import { uk } from '@/i18n/uk';
import { colors, spacing } from '@/theme';

const e = uk.myHealth.emergency;

/**
 * Placeholder for the medically verified emergency page: only the public
 * emergency numbers. No symptom checks and no "you are fine" messages.
 */
export default function EmergencyScreen() {
  const [failed, setFailed] = useState(false);
  const call = (number: string) => {
    setFailed(false);
    Linking.openURL(`tel:${number}`).catch(() => setFailed(true));
  };
  return (
    <Screen edges={[]}>
      <View style={styles.content}>
        <AppText variant="heading">{e.lead}</AppText>
        <Button
          label={e.call103}
          accessibilityHint={e.call103Hint}
          icon={<Phone size={18} color={colors.onPrimary} />}
          onPress={() => call('103')}
          fullWidth
        />
        <AppText variant="callout" color="textMuted">
          {e.call103Hint}
        </AppText>
        <Button
          label={e.call112}
          accessibilityHint={e.call112Hint}
          variant="secondary"
          icon={<Phone size={18} color={colors.primary} />}
          onPress={() => call('112')}
          fullWidth
        />
        <AppText variant="callout" color="textMuted">
          {e.call112Hint}
        </AppText>
        {failed ? <ErrorMessage message={e.callFailed} /> : null}
        <Notice title={e.pendingTitle}>{e.pending}</Notice>
        <AppText variant="callout" color="textMuted">
          {e.noAssessment}
        </AppText>
        <AppText variant="caption" color="textMuted">
          {e.sources}
        </AppText>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.lg },
});
