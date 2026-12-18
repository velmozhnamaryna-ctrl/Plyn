import { GoalsChoice } from '@/components/profile/GoalsChoice';
import { OnboardingStepScreen } from '@/components/onboarding/OnboardingStepScreen';
import { uk } from '@/i18n/uk';
import { useReadyData } from '@/providers/AppDataProvider';

export default function GoalsStep() {
  const { profile } = useReadyData();
  return (
    <OnboardingStepScreen
      step="goals"
      title={uk.onboarding.goals.title}
      subtitle={uk.onboarding.goals.subtitle}
      answered={profile.preferences.goals.length > 0}
    >
      <GoalsChoice label={uk.onboarding.goals.title} />
    </OnboardingStepScreen>
  );
}
