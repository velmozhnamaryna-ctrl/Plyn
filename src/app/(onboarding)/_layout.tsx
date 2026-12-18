import { Redirect, Stack } from 'expo-router';

import { LaunchView } from '@/components/LaunchView';
import { useAppData } from '@/providers/AppDataProvider';
import { colors } from '@/theme';

/** Onboarding: available until it is finished, then never opened automatically again. */
export default function OnboardingLayout() {
  const { state } = useAppData();

  if (state.status !== 'ready') return <LaunchView />;
  if (state.settings.onboardingCompleted) return <Redirect href="/today" />;

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        // Back navigation follows the questionnaire order (see OnboardingStepScreen),
        // so the iOS swipe gesture is disabled to keep it consistent after a resume.
        gestureEnabled: false,
        contentStyle: { backgroundColor: colors.background },
      }}
    />
  );
}
