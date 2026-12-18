import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { CompositionFields } from '@/components/profile/CompositionFields';
import { FormScreen } from '@/components/profile/FormScreen';
import { fieldError } from '@/components/profile/fieldError';
import { AppText, ChoiceList, SectionTitle, TextField } from '@/components/ui';
import { toInputValue } from '@/domain/format';
import { estimatedBirthYear, normalizeText, parseOptionalMonthYear, parseOptionalYear } from '@/domain/validation';
import { uk } from '@/i18n/uk';
import { useReadyData } from '@/providers/AppDataProvider';
import { spacing } from '@/theme';
import {
  CURRENT_STONE_STATUSES,
  RECURRENCE_OPTIONS,
  type CurrentStoneStatus,
  type Recurrence,
  type StoneComposition,
} from '@/types/profile';

const recurrenceOptions = RECURRENCE_OPTIONS.map((value) => ({ value, label: uk.options.recurrence[value] }));
const statusOptions = CURRENT_STONE_STATUSES.map((value) => ({ value, label: uk.options.currentStatus[value] }));

export default function HistoryScreen() {
  const { profile, updateProfile } = useReadyData();
  const initial = profile.history;
  const [firstYear, setFirstYear] = useState(toInputValue(initial.firstEpisodeYear));
  const [recurrence, setRecurrence] = useState<Recurrence | undefined>(initial.recurrence);
  const [status, setStatus] = useState<CurrentStoneStatus | undefined>(initial.currentStatus);
  const [composition, setComposition] = useState<StoneComposition>(initial.composition);
  const [source, setSource] = useState(initial.composition.source ?? '');
  const [determinedOn, setDeterminedOn] = useState(initial.composition.determinedOn ?? '');
  const [checked, setChecked] = useState(false);

  const now = new Date();
  const parsedYear = parseOptionalYear(firstYear, {
    now,
    notBefore: estimatedBirthYear(profile.personal.age, now),
  });
  const parsedDate = parseOptionalMonthYear(determinedOn, now);

  async function save() {
    setChecked(true);
    if (!parsedYear.ok || !parsedDate.ok) return false;
    await updateProfile((p) => ({
      ...p,
      history: {
        firstEpisodeYear: parsedYear.value,
        recurrence,
        currentStatus: status,
        composition: {
          ...composition,
          source: normalizeText(source, 300),
          determinedOn: parsedDate.value,
        },
      },
    }));
    return true;
  }

  return (
    <FormScreen onSave={save}>
      <TextField
        label={uk.history.firstEpisodeYear}
        value={firstYear}
        onChangeText={setFirstYear}
        keyboardType="number-pad"
        maxLength={4}
        error={checked ? fieldError(parsedYear) : undefined}
      />
      <View style={styles.group}>
        <AppText variant="label">{uk.history.recurrence}</AppText>
        <ChoiceList
          label={uk.history.recurrence}
          mode="single"
          options={recurrenceOptions}
          isSelected={(v) => recurrence === v}
          onToggle={(v) => setRecurrence((c) => (c === v ? undefined : v))}
        />
      </View>
      <View style={styles.group}>
        <AppText variant="label">{uk.history.currentStatus}</AppText>
        <ChoiceList
          label={uk.history.currentStatus}
          mode="single"
          options={statusOptions}
          isSelected={(v) => status === v}
          onToggle={(v) => setStatus((c) => (c === v ? undefined : v))}
        />
      </View>
      <SectionTitle>{uk.history.composition}</SectionTitle>
      <CompositionFields
        composition={composition}
        onChange={setComposition}
        questionLabel={uk.history.composition}
        confirmationLabel={uk.history.confirmation}
      />
      <TextField
        label={uk.history.source}
        hint={uk.history.sourceHint}
        value={source}
        onChangeText={setSource}
        maxLength={300}
      />
      <TextField
        label={uk.history.determinedOn}
        hint={uk.history.determinedOnHint}
        value={determinedOn}
        onChangeText={setDeterminedOn}
        keyboardType="numbers-and-punctuation"
        maxLength={7}
        error={checked ? fieldError(parsedDate) : undefined}
      />
    </FormScreen>
  );
}

const styles = StyleSheet.create({
  group: { gap: spacing.sm },
});
