import { useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Wordmark } from '@/components/brand/Wordmark';
import { AppText, Button, ConfirmDialog, ErrorMessage } from '@/components/ui';
import { uk } from '@/i18n/uk';
import { useAppData } from '@/providers/AppDataProvider';
import { colors, maxContentWidth, spacing } from '@/theme';

/**
 * Logo while storage opens, or an error with recovery actions. `section` is
 * set when storage is ready but a section's data (daily care, «Моє здоров’я»)
 * is still loading or failed to load.
 */
export function LaunchView({ section }: { section?: { status: 'loading' | 'error'; retry: () => void } } = {}) {
  const { state: appState, retry: retryApp, deletePersonalData } = useAppData();
  const state =
    section?.status === 'error'
      ? ({ status: 'error', reason: 'app' } as const)
      : section?.status === 'loading'
        ? ({ status: 'loading' } as const)
        : appState;
  const retry = section?.status === 'error' ? section.retry : retryApp;
  const [confirmVisible, setConfirmVisible] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const unreadable = state.status === 'error' && state.reason === 'medical-unreadable';

  async function reset() {
    setDeleting(true);
    try {
      await deletePersonalData();
    } finally {
      setDeleting(false);
      setConfirmVisible(false);
    }
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.content}>
        <Wordmark />
        {state.status === 'error' ? (
          <View style={styles.error}>
            <ErrorMessage
              title={unreadable ? uk.launch.unreadableTitle : uk.launch.errorTitle}
              message={unreadable ? uk.launch.unreadableMessage : uk.launch.errorMessage}
              retryLabel={uk.launch.retry}
              onRetry={retry}
            />
            {unreadable ? (
              <Button label={uk.launch.unreadableReset} variant="danger" onPress={() => setConfirmVisible(true)} />
            ) : null}
          </View>
        ) : (
          <View style={styles.status} accessible accessibilityLabel={uk.launch.loading}>
            <ActivityIndicator color={colors.primary} />
            <AppText variant="caption" color="textMuted" importantForAccessibility="no">
              {uk.launch.loading}
            </AppText>
          </View>
        )}
      </View>
      <ConfirmDialog
        visible={confirmVisible}
        title={uk.launch.unreadableDialogTitle}
        message={uk.launch.unreadableDialogMessage}
        confirmLabel={uk.privacy.deleteConfirm}
        destructive
        loading={deleting}
        onConfirm={reset}
        onCancel={() => setConfirmVisible(false)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  content: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xxl,
    paddingHorizontal: spacing.xl,
  },
  status: { alignItems: 'center', gap: spacing.sm, minHeight: 48 },
  error: { width: '100%', maxWidth: maxContentWidth, gap: spacing.md },
});
