import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { FormScreen } from '@/components/profile/FormScreen';
import { fieldError } from '@/components/profile/fieldError';
import { AppText, Chip, TextField } from '@/components/ui';
import { toInputValue } from '@/domain/format';
import { LIMITS, normalizeText, parseOptionalNumber, parseOptionalYear, type Parsed } from '@/domain/validation';
import { uk } from '@/i18n/uk';
import { useReadyData } from '@/providers/AppDataProvider';
import { spacing } from '@/theme';
import type { AgeInfo } from '@/types/profile';

type AgeKind = AgeInfo['kind'];

export default function PersonalScreen() {
  const { profile, updateProfile } = useReadyData();
  const initial = profile.personal;
  const [name, setName] = useState(initial.name ?? '');
  const [ageKind, setAgeKind] = useState<AgeKind>(initial.age?.kind ?? 'age');
  const [age, setAge] = useState(toInputValue(initial.age?.value));
  const [height, setHeight] = useState(toInputValue(initial.heightCm));
  const [weight, setWeight] = useState(toInputValue(initial.weightKg));
  const [checked, setChecked] = useState(false);

  const now = new Date();
  const parsedAge: Parsed<number> =
    ageKind === 'age'
      ? parseOptionalNumber(age, { ...LIMITS.age, integer: true })
      : parseOptionalYear(age, { now });
  const parsedHeight = parseOptionalNumber(height, LIMITS.heightCm);
  const parsedWeight = parseOptionalNumber(weight, LIMITS.weightKg);

  async function save() {
    setChecked(true);
    if (!parsedAge.ok || !parsedHeight.ok || !parsedWeight.ok) return false;
    const ageValue = parsedAge.value;
    await updateProfile((p) => ({
      ...p,
      personal: {
        name: normalizeText(name, 80),
        age: ageValue === undefined ? undefined : { kind: ageKind, value: ageValue },
        heightCm: parsedHeight.value,
        weightKg: parsedWeight.value,
      },
    }));
    return true;
  }

  return (
    <FormScreen onSave={save}>
      <TextField
        label={uk.personal.name}
        value={name}
        onChangeText={setName}
        autoComplete="off"
        autoCorrect={false}
        maxLength={80}
      />
      <View style={styles.group}>
        <AppText variant="label">{uk.personal.ageMode}</AppText>
        <View style={styles.chips} accessibilityRole="radiogroup" accessibilityLabel={uk.personal.ageMode}>
          {(['age', 'birthYear'] as const).map((kind) => (
            <Chip
              key={kind}
              label={kind === 'age' ? uk.personal.age : uk.personal.birthYear}
              selected={ageKind === kind}
              onPress={() => {
                setAgeKind(kind);
                setAge('');
              }}
            />
          ))}
        </View>
      </View>
      <TextField
        label={ageKind === 'age' ? uk.personal.age : uk.personal.birthYear}
        hint={ageKind === 'age' ? uk.personal.ageUnit : undefined}
        value={age}
        onChangeText={setAge}
        keyboardType="number-pad"
        maxLength={4}
        error={checked ? fieldError(parsedAge) : undefined}
      />
      <TextField
        label={uk.personal.height}
        value={height}
        onChangeText={setHeight}
        keyboardType="decimal-pad"
        maxLength={5}
        error={checked ? fieldError(parsedHeight) : undefined}
      />
      <TextField
        label={uk.personal.weight}
        value={weight}
        onChangeText={setWeight}
        keyboardType="decimal-pad"
        maxLength={5}
        error={checked ? fieldError(parsedWeight) : undefined}
      />
    </FormScreen>
  );
}

const styles = StyleSheet.create({
  group: { gap: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
