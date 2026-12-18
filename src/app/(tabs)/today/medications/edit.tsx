import { router, useLocalSearchParams } from 'expo-router';
import { X } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { FormScreen } from '@/components/profile/FormScreen';
import { AppText, Button, Card, Chip, ChoiceList, ConfirmDialog, TextField, ToggleRow } from '@/components/ui';
import { formatUserDate, parseUserDate, parseUserTime } from '@/domain/localDate';
import { normalizeTimes, normalizeWeekdays, validateMedication, type MedicationValidationError } from '@/domain/medications';
import { normalizeText } from '@/domain/validation';
import { uk } from '@/i18n/uk';
import { useCare } from '@/providers/CareProvider';
import { colors, radii, spacing } from '@/theme';
import {
  DOSE_UNITS,
  MEDICATION_FORMS,
  type DoseUnit,
  type MedicationForm,
  type MedicationFrequency,
  type MedicationInput,
  type Weekday,
} from '@/types/care';

const t = uk.care.medications;
const f = t.form;

/** Add or edit a medicine exactly as prescribed. The app never changes the scheme. */
export default function MedicationEditScreen() {
  const params = useLocalSearchParams<{ id?: string }>();
  const { medications, today, saveMedication, deleteMedication } = useCare();
  const existing = params.id ? medications.find((m) => m.id === Number(params.id)) : undefined;

  const [name, setName] = useState(existing?.name ?? '');
  const [doseAmount, setDoseAmount] = useState(existing?.doseAmount ?? '');
  const [doseUnit, setDoseUnit] = useState<DoseUnit | undefined>(existing?.doseUnit);
  const [form, setForm] = useState<MedicationForm | undefined>(existing?.form);
  const [kind, setKind] = useState<MedicationFrequency['kind']>(existing?.frequency.kind ?? 'daily');
  const [intervalDays, setIntervalDays] = useState(
    existing?.frequency.kind === 'interval' ? String(existing.frequency.days) : '2',
  );
  const [weekdays, setWeekdays] = useState<Weekday[]>(existing?.frequency.kind === 'weekdays' ? existing.frequency.days : []);
  const [times, setTimes] = useState<string[]>(existing?.times ?? []);
  const [newTime, setNewTime] = useState('');
  const [newTimeError, setNewTimeError] = useState(false);
  const [startDate, setStartDate] = useState(formatUserDate(existing?.startDate ?? today));
  const [endDate, setEndDate] = useState(existing?.endDate ? formatUserDate(existing.endDate) : '');
  const [instructions, setInstructions] = useState(existing?.doctorInstructions ?? '');
  const [notes, setNotes] = useState(existing?.notes ?? '');
  const [reminders, setReminders] = useState(existing?.remindersEnabled ?? true);
  const [errors, setErrors] = useState<MedicationValidationError[]>([]);
  const [confirm, setConfirm] = useState(false);
  const [deleting, setDeleting] = useState(false);

  function addTime() {
    const parsed = parseUserTime(newTime);
    if (!parsed) {
      setNewTimeError(true);
      return;
    }
    setNewTimeError(false);
    setTimes((list) => normalizeTimes([...list, parsed]));
    setNewTime('');
  }

  function frequency(): MedicationFrequency {
    if (kind === 'interval') return { kind, days: /^\d{1,2}$/.test(intervalDays.trim()) ? Number(intervalDays) : NaN };
    if (kind === 'weekdays') return { kind, days: normalizeWeekdays(weekdays) };
    return { kind: 'daily' };
  }

  async function save() {
    // A time typed but not added yet is most likely meant to be added.
    let allTimes = times;
    if (newTime.trim() !== '') {
      const parsed = parseUserTime(newTime);
      if (!parsed) {
        setNewTimeError(true);
        return false;
      }
      allTimes = normalizeTimes([...times, parsed]);
      setTimes(allTimes);
      setNewTime('');
    }
    const end = endDate.trim() === '' ? undefined : (parseUserDate(endDate) ?? 'invalid');
    const input: MedicationInput = {
      name: name.trim(),
      doseAmount: normalizeText(doseAmount, 40),
      doseUnit,
      form,
      frequency: frequency(),
      times: allTimes,
      startDate: parseUserDate(startDate) ?? 'invalid',
      endDate: end,
      doctorInstructions: normalizeText(instructions),
      notes: normalizeText(notes),
      remindersEnabled: reminders,
    };
    const found = validateMedication(input);
    setErrors(found);
    if (found.length > 0) return false;
    await saveMedication(input, existing?.id);
    return true;
  }

  async function remove() {
    if (!existing) return;
    setDeleting(true);
    try {
      await deleteMedication(existing.id);
      setConfirm(false);
      if (router.canGoBack()) router.back();
    } finally {
      setDeleting(false);
    }
  }

  const err = (...codes: MedicationValidationError[]) => {
    const code = codes.find((c) => errors.includes(c));
    return code ? f.errors[code] : undefined;
  };

  return (
    <FormScreen onSave={save} description={f.intro}>
      <TextField label={f.name} value={name} onChangeText={setName} maxLength={120} error={err('name-required')} />
      <TextField label={f.doseAmount} hint={f.doseAmountHint} value={doseAmount} onChangeText={setDoseAmount} maxLength={40} />
      <ChipGroup
        label={f.doseUnit}
        options={DOSE_UNITS.map((u) => ({ value: u, label: t.units[u] }))}
        value={doseUnit}
        onChange={setDoseUnit}
      />
      <ChipGroup label={f.form} options={MEDICATION_FORMS.map((v) => ({ value: v, label: t.forms[v] }))} value={form} onChange={setForm} />

      <AppText variant="label">{f.frequency}</AppText>
      <ChoiceList
        label={f.frequency}
        mode="single"
        options={[
          { value: 'daily', label: f.daily },
          { value: 'interval', label: f.interval },
          { value: 'weekdays', label: f.weekdays },
        ]}
        isSelected={(v) => v === kind}
        onToggle={(v) => setKind(v)}
      />
      {kind === 'interval' ? (
        <TextField
          label={f.intervalDays}
          value={intervalDays}
          onChangeText={setIntervalDays}
          keyboardType="number-pad"
          maxLength={2}
          error={err('bad-interval')}
        />
      ) : null}
      {kind === 'weekdays' ? (
        <View style={styles.stack}>
          <View style={styles.chips}>
            {([1, 2, 3, 4, 5, 6, 7] as const).map((d) => (
              <Chip
                key={d}
                label={t.weekdaysShort[d - 1]!}
                selected={weekdays.includes(d)}
                onPress={() => setWeekdays((list) => (list.includes(d) ? list.filter((x) => x !== d) : [...list, d]))}
              />
            ))}
          </View>
          {err('no-weekdays') ? (
            <AppText variant="caption" color="danger">
              {err('no-weekdays')}
            </AppText>
          ) : null}
        </View>
      ) : null}

      <Card style={styles.stack}>
        <AppText variant="label">{f.times}</AppText>
        <AppText variant="caption" color="textMuted">
          {f.timesHint}
        </AppText>
        <View style={styles.chips}>
          {times.map((time) => (
            <Pressable
              key={time}
              accessibilityRole="button"
              accessibilityLabel={f.removeTime(time)}
              onPress={() => setTimes((list) => list.filter((x) => x !== time))}
              style={styles.timeChip}
            >
              <AppText variant="callout">{time}</AppText>
              <X size={16} color={colors.text} />
            </Pressable>
          ))}
        </View>
        <View style={styles.addTime}>
          <View style={styles.flex}>
            <TextField
              label={f.newTime}
              hint={uk.care.water.entryScreen.timeHint}
              value={newTime}
              onChangeText={setNewTime}
              keyboardType="numbers-and-punctuation"
              maxLength={5}
              error={newTimeError ? f.errors['bad-time'] : err('too-many-times')}
            />
          </View>
          <Button label={f.addTime} variant="secondary" onPress={addTime} />
        </View>
      </Card>

      <TextField
        label={f.startDate}
        hint={uk.care.water.entryScreen.dateHint}
        value={startDate}
        onChangeText={setStartDate}
        maxLength={10}
        error={err('bad-start-date')}
      />
      <TextField
        label={f.endDate}
        hint={f.endDateHint}
        value={endDate}
        onChangeText={setEndDate}
        maxLength={10}
        error={err('bad-end-date', 'end-before-start')}
      />
      <TextField
        label={f.doctorInstructions}
        hint={f.doctorInstructionsHint}
        value={instructions}
        onChangeText={setInstructions}
        multiline
        maxLength={2000}
      />
      <TextField label={f.notes} value={notes} onChangeText={setNotes} multiline maxLength={2000} />
      <Card padded={false}>
        <ToggleRow label={f.reminders} value={reminders} onValueChange={setReminders} />
      </Card>

      {existing ? <Button label={f.delete} variant="danger" onPress={() => setConfirm(true)} /> : null}
      <ConfirmDialog
        visible={confirm}
        title={f.deleteTitle}
        message={f.deleteMessage}
        confirmLabel={f.delete}
        destructive
        loading={deleting}
        onConfirm={remove}
        onCancel={() => setConfirm(false)}
      />
    </FormScreen>
  );
}

function ChipGroup<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { value: T; label: string }[];
  value: T | undefined;
  onChange: (value: T | undefined) => void;
}) {
  return (
    <View style={styles.stack} accessibilityLabel={label}>
      <AppText variant="label">{label}</AppText>
      <View style={styles.chips}>
        {options.map((o) => (
          <Chip key={o.value} label={o.label} selected={value === o.value} onPress={() => onChange(value === o.value ? undefined : o.value)} />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  flex: { flex: 1 },
  addTime: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.sm },
  timeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    minHeight: 40,
    paddingHorizontal: spacing.md,
    borderRadius: radii.pill,
    backgroundColor: colors.secondary,
  },
});
