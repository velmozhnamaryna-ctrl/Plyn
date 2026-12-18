import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Wordmark } from '@/components/brand/Wordmark';
import { AppText, Button, ErrorMessage, ProgressIndicator, Screen } from '@/components/ui';
import { ONBOARDING_TOTAL } from '@/domain/onboarding';
import { uk } from '@/i18n/uk';
import { ONBOARDING_ROUTES } from '@/navigation/onboardingRoutes';
import { useReadyData } from '@/providers/AppDataProvider';
import { spacing } from '@/theme';

/** Onboarding step 1. */
export default function WelcomeScreen() {
  const { setOnboardingStep } = useReadyData();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  useFocusEffect(useCallback(() => setBusy(false), []));

  async function handleStart() {
    setBusy(true);
    setFailed(false);
    try {
      await setOnboardingStep('reason');
      router.push(ONBOARDING_ROUTES.reason);
    } catch {
      setFailed(true);
      setBusy(false);
    }
  }

  return (
    <Screen
      edges={['top', 'bottom']}
      footer={
        <View style={styles.footer}>
          {failed ? <ErrorMessage message={uk.welcome.startError} /> : null}
          <Button label={uk.welcome.start} onPress={handleStart} loading={busy} fullWidth />
          <AppText variant="caption" color="textMuted" align="center">
            {uk.welcome.noAccount}
          </AppText>
        </View>
      }
    >
      <ProgressIndicator current={1} total={ONBOARDING_TOTAL} label={uk.onboarding.progress(1, ONBOARDING_TOTAL)} />
      <View style={styles.hero}>
        <Wordmark logoSize={112} />
        <AppText variant="heading" align="center" color="primary">
          {uk.app.slogan}
        </AppText>
        <AppText variant="body" align="center" style={styles.intro}>
          {uk.welcome.intro}
        </AppText>
        <AppText variant="caption" color="textMuted" align="center">
          {uk.app.disclaimer}
        </AppText>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: spacing.lg,
    paddingVertical: spacing.xl,
  },
  intro: { marginTop: spacing.sm },
  footer: { gap: spacing.sm },
});
