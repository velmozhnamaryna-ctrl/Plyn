import { StyleSheet, View } from 'react-native';

import { Chip, TextField } from '@/components/ui';
import { uk } from '@/i18n/uk';
import { spacing } from '@/theme';

export interface TimePreset {
  label: string;
  date: string;
  time: string;
}

interface DateTimeFieldsProps {
  date: string;
  time: string;
  onDateChange: (value: string) => void;
  onTimeChange: (value: string) => void;
  dateLabel?: string;
  timeLabel?: string;
  dateHint?: string;
  timeHint?: string;
  dateError?: string;
  timeError?: string;
  presets?: TimePreset[];
}

/** Date ("ДД.ММ.РРРР") and time ("ГГ:ХХ") inputs with optional one-tap presets. */
export function DateTimeFields(props: DateTimeFieldsProps) {
  const e = uk.care.water.entryScreen;
  return (
    <View style={styles.container}>
      {props.presets ? (
        <View style={styles.chips}>
          {props.presets.map((preset) => (
            <Chip
              key={preset.label}
              label={preset.label}
              selected={false}
              onPress={() => {
                props.onDateChange(preset.date);
                props.onTimeChange(preset.time);
              }}
            />
          ))}
        </View>
      ) : null}
      <View style={styles.row}>
        <View style={styles.field}>
          <TextField
            label={props.dateLabel ?? e.date}
            hint={props.dateHint ?? e.dateHint}
            value={props.date}
            onChangeText={props.onDateChange}
            keyboardType="numbers-and-punctuation"
            maxLength={10}
            error={props.dateError}
          />
        </View>
        <View style={styles.field}>
          <TextField
            label={props.timeLabel ?? e.time}
            hint={props.timeHint ?? e.timeHint}
            value={props.time}
            onChangeText={props.onTimeChange}
            keyboardType="numbers-and-punctuation"
            maxLength={5}
            error={props.timeError}
          />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.md },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  field: { flexGrow: 1, flexBasis: 140 },
});
