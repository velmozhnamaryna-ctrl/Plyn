import { Pressable, StyleSheet, View } from 'react-native';
import { Check } from 'lucide-react-native';

import { colors, radii, spacing, touchTarget } from '@/theme';

import { AppText } from './AppText';

export interface ChoiceOption<T extends string> {
  value: T;
  label: string;
  description?: string;
}

interface ChoiceListProps<T extends string> {
  /** Accessible name of the whole group (usually the question). */
  label: string;
  options: readonly ChoiceOption<T>[];
  /** `single` behaves as radio buttons, `multiple` as checkboxes. */
  mode: 'single' | 'multiple';
  isSelected: (value: T) => boolean;
  onToggle: (value: T) => void;
}

/**
 * Large, easy-to-hit answer options. Nothing is preselected: the caller
 * decides selection, and pressing a selected single-choice option clears it.
 */
export function ChoiceList<T extends string>({ label, options, mode, isSelected, onToggle }: ChoiceListProps<T>) {
  return (
    <View
      style={styles.list}
      accessibilityRole={mode === 'single' ? 'radiogroup' : 'list'}
      accessibilityLabel={label}
    >
      {options.map((option) => {
        const selected = isSelected(option.value);
        return (
          <Pressable
            key={option.value}
            accessibilityRole={mode === 'single' ? 'radio' : 'checkbox'}
            accessibilityState={{ checked: selected }}
            accessibilityLabel={option.label}
            accessibilityHint={option.description}
            onPress={() => onToggle(option.value)}
            style={({ pressed }) => [
              styles.option,
              selected && styles.optionSelected,
              pressed && styles.pressed,
            ]}
          >
            <View
              style={[
                mode === 'single' ? styles.radio : styles.checkbox,
                selected && styles.indicatorSelected,
              ]}
            >
              {selected ? (
                mode === 'single' ? (
                  <View style={styles.radioDot} />
                ) : (
                  <Check size={16} color={colors.onPrimary} strokeWidth={3} />
                )
              ) : null}
            </View>
            <View style={styles.texts}>
              <AppText variant="body">{option.label}</AppText>
              {option.description ? (
                <AppText variant="caption" color="textMuted">
                  {option.description}
                </AppText>
              ) : null}
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

const INDICATOR = 24;

const styles = StyleSheet.create({
  list: {
    gap: spacing.sm,
  },
  option: {
    minHeight: touchTarget + spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderRadius: radii.md,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  optionSelected: {
    borderColor: colors.primary,
    backgroundColor: colors.secondary,
  },
  pressed: {
    opacity: 0.85,
  },
  radio: {
    width: INDICATOR,
    height: INDICATOR,
    borderRadius: INDICATOR / 2,
    borderWidth: 2,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.onPrimary,
  },
  checkbox: {
    width: INDICATOR,
    height: INDICATOR,
    borderRadius: radii.sm - 2,
    borderWidth: 2,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  indicatorSelected: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  texts: {
    flex: 1,
    gap: spacing.xxs,
  },
});
