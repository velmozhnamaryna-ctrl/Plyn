import { OnboardingStepScreen } from '@/components/onboarding/OnboardingStepScreen';
import { ChoiceList } from '@/components/ui';
import { uk } from '@/i18n/uk';
import { useReadyData } from '@/providers/AppDataProvider';
import { VISIT_REASONS, type VisitReason } from '@/types/profile';

const options = VISIT_REASONS.map((value) => ({ value, label: uk.onboarding.reason.options[value] }));

export default function ReasonStep() {
  const { profile, updateProfile } = useReadyData();

  const toggle = (value: VisitReason) =>
    updateProfile((p) => ({ ...p, visitReason: p.visitReason === value ? undefined : value })).catch(() => undefined);

  return (
    <OnboardingStepScreen
      step="reason"
      title={uk.onboarding.reason.title}
      subtitle={uk.onboarding.reason.subtitle}
      answered={profile.visitReason !== undefined}
    >
      <ChoiceList
        label={uk.onboarding.reason.title}
        mode="single"
        options={options}
        isSelected={(value) => profile.visitReason === value}
        onToggle={toggle}
      />
    </OnboardingStepScreen>
  );
}
