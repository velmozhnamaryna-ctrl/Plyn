import { CompositionFields } from '@/components/profile/CompositionFields';
import { OnboardingStepScreen } from '@/components/onboarding/OnboardingStepScreen';
import { hasCompositionAnswer } from '@/domain/composition';
import { uk } from '@/i18n/uk';
import { useReadyData } from '@/providers/AppDataProvider';
import type { StoneComposition } from '@/types/profile';

export default function CompositionStep() {
  const { profile, updateProfile } = useReadyData();
  const composition = profile.history.composition;

  const onChange = (next: StoneComposition) =>
    updateProfile((p) => ({ ...p, history: { ...p.history, composition: next } })).catch(() => undefined);

  return (
    <OnboardingStepScreen
      step="composition"
      title={uk.onboarding.composition.title}
      subtitle={uk.onboarding.composition.subtitle}
      answered={hasCompositionAnswer(composition)}
    >
      <CompositionFields
        composition={composition}
        onChange={onChange}
        questionLabel={uk.onboarding.composition.title}
        confirmationLabel={uk.onboarding.composition.confirmationTitle}
      />
    </OnboardingStepScreen>
  );
}
