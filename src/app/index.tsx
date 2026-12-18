import { Redirect } from 'expo-router';

import { LaunchView } from '@/components/LaunchView';
import { ONBOARDING_ROUTES } from '@/navigation/onboardingRoutes';
import { useAppData } from '@/providers/AppDataProvider';

/** Launch screen: logo while storage opens, then home or the saved onboarding step. */
export default function LaunchScreen() {
  const { state } = useAppData();

  if (state.status !== 'ready') return <LaunchView />;

  const target = state.settings.onboardingCompleted
    ? '/today'
    : ONBOARDING_ROUTES[state.onboardingStep ?? 'welcome'];
  // The key remounts Redirect when the target changes, because this screen
  // stays mounted under the others.
  return <Redirect key={String(target)} href={target} />;
}
