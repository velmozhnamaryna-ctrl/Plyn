import type { Href } from 'expo-router';

import type { OnboardingStep } from '@/types/profile';

export const ONBOARDING_ROUTES: Record<OnboardingStep, Href> = {
  welcome: '/welcome',
  reason: '/onboarding/reason',
  composition: '/onboarding/composition',
  'current-status': '/onboarding/current-status',
  goals: '/onboarding/goals',
  done: '/onboarding/done',
};
