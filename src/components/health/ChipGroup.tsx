import { StyleSheet, View } from 'react-native';

import { AppText, Chip } from '@/components/ui';
import { spacing } from '@/theme';

interface ChipGroupProps<T extends string | number> {
  label: string;
  hint?: string;
  options: readonly { value: T; label: string }[];
  isSelected: (value: T) => boolean;
  onToggle: (value: T) => void;
  error?: string;
}

/** A labelled wrap of chips for short choices (single or multiple, decided by the caller). */
export function ChipGroup<T extends string | number>({ label, hint, options, isSelected, onToggle, error }: ChipGroupProps<T>) {
  return (
    <View style={styles.container}>
      <AppText variant="label">{label}</AppText>
      {hint ? (
        <AppText variant="caption" color="textMuted">
          {hint}
        </AppText>
      ) : null}
      <View style={styles.chips} accessibilityLabel={label}>
        {options.map((o) => (
          <Chip key={String(o.value)} label={o.label} selected={isSelected(o.value)} onPress={() => onToggle(o.value)} />
        ))}
      </View>
      {error ? (
        <AppText variant="caption" color="danger">
          {error}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
