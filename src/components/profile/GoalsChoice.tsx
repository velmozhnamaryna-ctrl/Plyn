import { ChoiceList } from '@/components/ui';
import { uk } from '@/i18n/uk';
import { useReadyData } from '@/providers/AppDataProvider';
import { HELP_GOALS, type HelpGoal } from '@/types/profile';

const options = HELP_GOALS.map((value) => ({ value, label: uk.options.goals[value] }));

/** Goals multiple choice; every change is saved immediately. */
export function GoalsChoice({ label }: { label: string }) {
  const { profile, updateProfile } = useReadyData();
  const goals = profile.preferences.goals;

  const toggle = (goal: HelpGoal) =>
    updateProfile((p) => {
      const current = p.preferences.goals;
      const next = current.includes(goal) ? current.filter((g) => g !== goal) : [...current, goal];
      return { ...p, preferences: { ...p.preferences, goals: HELP_GOALS.filter((g) => next.includes(g)) } };
    }).catch(() => undefined);

  return (
    <ChoiceList label={label} mode="multiple" options={options} isSelected={(g) => goals.includes(g)} onToggle={toggle} />
  );
}
