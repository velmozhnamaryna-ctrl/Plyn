import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText, Button, ErrorMessage, Notice, Screen, ScreenHeader } from '@/components/ui';
import { uk } from '@/i18n/uk';
import { useHealth } from '@/providers/HealthProvider';
import { spacing } from '@/theme';

const t = uk.myHealth.testData;

/**
 * Shown before «Моє здоров’я» opens while the protection is not verified on
 * devices (config/releaseGates). Deep links land here too, because the tab's
 * layout renders this instead of its screens.
 */
export function TestDataGate() {
  const { acknowledgeTestData } = useHealth();
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);

  async function confirm() {
    setSaving(true);
    setFailed(false);
    try {
      await acknowledgeTestData();
    } catch {
      setFailed(true);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Screen>
      <ScreenHeader title={t.title} subtitle={t.lead} />
      <View style={styles.stack}>
        <Notice tone="demo">{t.body}</Notice>
        <AppText variant="callout" color="textMuted">
          {t.documents}
        </AppText>
        {failed ? <ErrorMessage message={uk.forms.saveError} /> : null}
        <Button label={t.confirm} onPress={confirm} loading={saving} fullWidth />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  stack: { gap: spacing.lg },
});
