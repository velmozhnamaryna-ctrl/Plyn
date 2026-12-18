import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { BackHandler, StyleSheet, View } from 'react-native';
import { ChevronLeft } from 'lucide-react-native';

import { Logo } from '@/components/brand/Logo';
import { DemoModeNotice } from '@/components/DemoModeNotice';
import { AppText, Button, Card, ErrorMessage, ProgressIndicator, Screen } from '@/components/ui';
import { ONBOARDING_TOTAL, stepNumber } from '@/domain/onboarding';
import { uk } from '@/i18n/uk';
import { ONBOARDING_ROUTES } from '@/navigation/onboardingRoutes';
import { useReadyData } from '@/providers/AppDataProvider';
import { colors, spacing } from '@/theme';

export default function DoneStep() {
  const { setOnboardingStep, finishOnboarding } = useReadyData();
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);

  const goBack = useCallback(() => {
    router.dismissTo(ONBOARDING_ROUTES.goals);
    return true;
  }, []);

  useFocusEffect(
    useCallback(() => {
      setOnboardingStep('done').catch(() => undefined);
      const subscription = BackHandler.addEventListener('hardwareBackPress', goBack);
      return () => subscription.remove();
    }, [setOnboardingStep, goBack]),
  );

  async function finish() {
    setSaving(true);
    setFailed(false);
    try {
      // The (onboarding) layout redirects to the home screen afterwards.
      await finishOnboarding();
    } catch {
      setFailed(true);
      setSaving(false);
    }
  }

  const total = ONBOARDING_TOTAL;
  const current = stepNumber('done');

  return (
    <Screen
      edges={['top', 'bottom']}
      footer={
        <View style={styles.footer}>
          {failed ? <ErrorMessage message={uk.welcome.startError} /> : null}
          <Button label={uk.onboarding.done.goHome} onPress={finish} loading={saving} fullWidth />
        </View>
      }
    >
      <View style={styles.top}>
        <View style={styles.back}>
          <Button
            label={uk.onboarding.back}
            variant="ghost"
            icon={<ChevronLeft size={20} color={colors.primary} />}
            onPress={goBack}
          />
        </View>
        <ProgressIndicator current={current} total={total} label={uk.onboarding.progress(current, total)} />
      </View>
      <View style={styles.hero}>
        <Logo size={72} />
        <AppText variant="title" align="center" accessibilityRole="header">
          {uk.onboarding.done.title}
        </AppText>
        <AppText variant="body" align="center" color="textMuted">
          {uk.onboarding.done.settingsNote}
        </AppText>
      </View>
      <DemoModeNotice />
      <Card style={styles.limits}>
        <AppText variant="bodyStrong" accessibilityRole="header">
          {uk.onboarding.done.limitsTitle}
        </AppText>
        {uk.onboarding.done.limits.map((line) => (
          <View key={line} style={styles.bullet}>
            <View style={styles.dot} />
            <AppText variant="callout" style={styles.bulletText}>
              {line}
            </AppText>
          </View>
        ))}
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: { gap: spacing.md, marginBottom: spacing.lg },
  back: { alignSelf: 'flex-start', marginLeft: -spacing.xl, marginTop: -spacing.md },
  hero: { alignItems: 'center', gap: spacing.md, marginVertical: spacing.xl },
  limits: { gap: spacing.sm, marginTop: spacing.lg },
  bullet: { flexDirection: 'row', gap: spacing.sm, alignItems: 'flex-start' },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.primary, marginTop: 8 },
  bulletText: { flex: 1 },
  footer: { gap: spacing.md },
});
