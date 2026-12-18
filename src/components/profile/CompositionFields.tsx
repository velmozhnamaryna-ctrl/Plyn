import { StyleSheet, View } from 'react-native';

import { AppText, ChoiceList } from '@/components/ui';
import { toggleStoneType, toggleUnknownComposition } from '@/domain/composition';
import { uk } from '@/i18n/uk';
import { spacing } from '@/theme';
import {
  COMPOSITION_CONFIRMATIONS,
  STONE_TYPES,
  type CompositionConfirmation,
  type StoneComposition,
  type StoneType,
} from '@/types/profile';

const UNKNOWN = 'unknown' as const;
type CompositionOption = StoneType | typeof UNKNOWN;

const typeOptions = [
  ...STONE_TYPES.map((value) => ({ value: value as CompositionOption, label: uk.options.stoneTypes[value] })),
  { value: UNKNOWN as CompositionOption, label: uk.options.unknownComposition },
];

const confirmationOptions = COMPOSITION_CONFIRMATIONS.map((value) => ({
  value,
  label: uk.options.confirmation[value],
}));

interface CompositionFieldsProps {
  composition: StoneComposition;
  onChange: (composition: StoneComposition) => void;
  questionLabel: string;
  confirmationLabel: string;
}

/**
 * Multiple choice of stone types with an exclusive «Не знаю», plus the
 * question whether the composition was confirmed by a lab analysis.
 */
export function CompositionFields({ composition, onChange, questionLabel, confirmationLabel }: CompositionFieldsProps) {
  const toggle = (value: CompositionOption) =>
    onChange(value === UNKNOWN ? toggleUnknownComposition(composition) : toggleStoneType(composition, value));

  const toggleConfirmation = (value: CompositionConfirmation) =>
    onChange({ ...composition, confirmation: composition.confirmation === value ? undefined : value });

  return (
    <View style={styles.container}>
      <ChoiceList
        label={questionLabel}
        mode="multiple"
        options={typeOptions}
        isSelected={(value) => (value === UNKNOWN ? composition.unknown : composition.types.includes(value))}
        onToggle={toggle}
      />
      {composition.types.length > 0 ? (
        <View style={styles.confirmation}>
          <AppText variant="bodyStrong" accessibilityRole="header">
            {confirmationLabel}
          </AppText>
          <ChoiceList
            label={confirmationLabel}
            mode="single"
            options={confirmationOptions}
            isSelected={(value) => composition.confirmation === value}
            onToggle={toggleConfirmation}
          />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.xl },
  confirmation: { gap: spacing.md },
});
