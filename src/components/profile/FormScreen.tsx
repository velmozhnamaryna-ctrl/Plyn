import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { AccessibilityInfo, StyleSheet, View } from 'react-native';

import { DemoModeNotice } from '@/components/DemoModeNotice';
import { AppText, Button, ErrorMessage, Screen } from '@/components/ui';
import { uk } from '@/i18n/uk';
import { spacing } from '@/theme';

interface FormScreenProps {
  description?: string;
  children: ReactNode;
  /**
   * Validates and saves. Return false when validation failed, 'cancelled'
   * when the screen continues on its own (e.g. asks for a confirmation).
   */
  onSave: () => Promise<boolean | 'cancelled'>;
}

/** Edit screen with a fixed «Зберегти» button; goes back after a successful save. */
export function FormScreen({ description, children, onSave }: FormScreenProps) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    setSaving(true);
    setError(null);
    try {
      const ok = await onSave();
      if (ok === 'cancelled') return;
      if (!ok) {
        setError(uk.forms.fixErrors);
        return;
      }
      AccessibilityInfo.announceForAccessibility(uk.forms.saved);
      if (router.canGoBack()) router.back();
    } catch {
      setError(uk.forms.saveError);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Screen
      edges={[]}
      footer={
        <View style={styles.footer}>
          {error ? <ErrorMessage message={error} /> : null}
          <Button label={uk.forms.save} onPress={save} loading={saving} fullWidth />
        </View>
      }
    >
      <View style={styles.content}>
        <DemoModeNotice compact />
        {description ? (
          <AppText variant="callout" color="textMuted">
            {description}
          </AppText>
        ) : null}
        {children}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.lg },
  footer: { gap: spacing.md },
});
