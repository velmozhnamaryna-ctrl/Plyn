import { OnboardingStepScreen } from '@/components/onboarding/OnboardingStepScreen';
import { ChoiceList } from '@/components/ui';
import { uk } from '@/i18n/uk';
import { useReadyData } from '@/providers/AppDataProvider';
import { CURRENT_STONE_STATUSES, type CurrentStoneStatus } from '@/types/profile';

const options = CURRENT_STONE_STATUSES.map((value) => ({ value, label: uk.options.currentStatus[value] }));

export default function CurrentStatusStep() {
  const { profile, updateProfile } = useReadyData();
  const current = profile.history.currentStatus;

  const toggle = (value: CurrentStoneStatus) =>
    updateProfile((p) => ({
      ...p,
      history: { ...p.history, currentStatus: p.history.currentStatus === value ? undefined : value },
    })).catch(() => undefined);

  return (
    <OnboardingStepScreen
      step="current-status"
      title={uk.onboarding.currentStatus.title}
      subtitle={uk.onboarding.currentStatus.subtitle}
      answered={current !== undefined}
    >
      <ChoiceList
        label={uk.onboarding.currentStatus.title}
        mode="single"
        options={options}
        isSelected={(value) => current === value}
        onToggle={toggle}
      />
    </OnboardingStepScreen>
  );
}
