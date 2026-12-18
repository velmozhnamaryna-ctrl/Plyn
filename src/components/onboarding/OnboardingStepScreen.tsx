import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState, type ReactNode } from 'react';
import { BackHandler, StyleSheet, View } from 'react-native';
import { ChevronLeft } from 'lucide-react-native';

import { AppText, Button, ErrorMessage, ProgressIndicator, Screen } from '@/components/ui';
import { DemoModeNotice } from '@/components/DemoModeNotice';
import { ONBOARDING_TOTAL, nextStep, previousStep, stepNumber } from '@/domain/onboarding';
import { uk } from '@/i18n/uk';
import { ONBOARDING_ROUTES } from '@/navigation/onboardingRoutes';
import { useReadyData } from '@/providers/AppDataProvider';
import { colors, spacing } from '@/theme';
import type { OnboardingStep } from '@/types/profile';

interface OnboardingStepScreenProps {
  step: OnboardingStep;
  title: string;
  subtitle?: string;
  /** Whether the question has an answer. Unanswered medical questions show «Пропустити». */
  answered: boolean;
  children: ReactNode;
}

/**
 * Frame of a question step: progress, back, question, answers and a single
 * forward action («Далі» or «Пропустити»). The current step is saved so the
 * flow resumes here after the app restarts.
 */
export function OnboardingStepScreen({ step, title, subtitle, answered, children }: OnboardingStepScreenProps) {
  const { setOnboardingStep, saveFailed } = useReadyData();
  const [navigating, setNavigating] = useState(false);

  const goBack = useCallback(() => {
    const previous = previousStep(step);
    if (previous) router.dismissTo(ONBOARDING_ROUTES[previous]);
    return true;
  }, [step]);

  useFocusEffect(
    useCallback(() => {
      setNavigating(false);
      setOnboardingStep(step).catch(() => undefined);
      // Android back button follows the questionnaire order, also after a resume.
      const subscription = BackHandler.addEventListener('hardwareBackPress', goBack);
      return () => subscription.remove();
    }, [step, setOnboardingStep, goBack]),
  );

  function goNext() {
    const next = nextStep(step);
    if (!next) return;
    setNavigating(true);
    router.push(ONBOARDING_ROUTES[next]);
  }

  return (
    <Screen
      edges={['top', 'bottom']}
      footer={
        <View style={styles.footer}>
          {saveFailed ? <ErrorMessage message={uk.onboarding.saveError} /> : null}
          {answered ? (
            <Button label={uk.onboarding.next} onPress={goNext} disabled={navigating} fullWidth />
          ) : (
            <>
              <Button
                label={uk.onboarding.skip}
                variant="secondary"
                onPress={goNext}
                disabled={navigating}
                fullWidth
                accessibilityHint={uk.onboarding.skipHint}
              />
              <AppText variant="caption" color="textMuted" align="center">
                {uk.onboarding.skipHint}
              </AppText>
            </>
          )}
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
        <ProgressIndicator
          current={stepNumber(step)}
          total={ONBOARDING_TOTAL}
          label={uk.onboarding.progress(stepNumber(step), ONBOARDING_TOTAL)}
        />
      </View>
      <DemoModeNotice compact />
      <View style={styles.header}>
        <AppText variant="title" accessibilityRole="header">
          {title}
        </AppText>
        {subtitle ? (
          <AppText variant="callout" color="textMuted">
            {subtitle}
          </AppText>
        ) : null}
      </View>
      {children}
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: {
    gap: spacing.md,
    marginBottom: spacing.lg,
  },
  back: {
    alignSelf: 'flex-start',
    marginLeft: -spacing.xl,
    marginTop: -spacing.md,
  },
  header: {
    gap: spacing.xs,
    marginVertical: spacing.lg,
  },
  footer: {
    gap: spacing.sm,
  },
});
