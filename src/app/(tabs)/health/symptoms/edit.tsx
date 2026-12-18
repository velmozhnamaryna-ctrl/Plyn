import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { DateTimeFields } from '@/components/care/DateTimeFields';
import { ChipGroup } from '@/components/health/ChipGroup';
import { FormScreen } from '@/components/profile/FormScreen';
import { AppText, Button, ChoiceList, ConfirmDialog, TextField } from '@/components/ui';
import { formatUserDate, parseUserDate, parseUserTime } from '@/domain/localDate';
import { validateSymptomEntry, type SymptomValidationError } from '@/domain/symptoms';
import { normalizeText } from '@/domain/validation';
import { uk } from '@/i18n/uk';
import { useCare } from '@/providers/CareProvider';
import { useHealth } from '@/providers/HealthProvider';
import { WELLBEING_LEVELS, type WellbeingLevel } from '@/types/care';
import {
  ACCOMPANYING_SYMPTOMS,
  PAIN_LOCATIONS,
  PAIN_MAX,
  PAIN_MIN,
  SYMPTOM_DURATIONS,
  type AccompanyingSymptom,
  type PainLocation,
  type SymptomDuration,
} from '@/types/health';

const t = uk.myHealth.symptoms;
const f = t.form;
const PAIN_VALUES = Array.from({ length: PAIN_MAX - PAIN_MIN + 1 }, (_, i) => PAIN_MIN + i);
const toggle = <T,>(list: T[], value: T) => (list.includes(value) ? list.filter((x) => x !== value) : [...list, value]);

/** A diary entry. The optional wellbeing mark is the same record «Сьогодні» shows. */
export default function SymptomEditScreen() {
  const params = useLocalSearchParams<{ id?: string }>();
  const { symptoms, wellbeing, saveSymptom, deleteSymptom } = useHealth();
  const { now } = useCare();
  const existing = params.id ? symptoms.find((s) => s.id === Number(params.id)) : undefined;
  const linked = existing ? wellbeing.find((w) => w.symptomEntryId === existing.id) : undefined;
  const [initial] = useState(() => now());

  const [date, setDate] = useState(formatUserDate(existing?.date ?? initial.date));
  const [time, setTime] = useState(existing?.time ?? initial.time);
  const [pain, setPain] = useState<number | undefined>(existing?.pain);
  const [locations, setLocations] = useState<PainLocation[]>(existing?.locations ?? []);
  const [locationNote, setLocationNote] = useState(existing?.locationNote ?? '');
  const [duration, setDuration] = useState<SymptomDuration | undefined>(existing?.duration);
  const [accompanying, setAccompanying] = useState<AccompanyingSymptom[]>(existing?.symptoms ?? []);
  const [symptomsNote, setSymptomsNote] = useState(existing?.symptomsNote ?? '');
  const [level, setLevel] = useState<WellbeingLevel | null>(linked?.level ?? null);
  const [notes, setNotes] = useState(existing?.notes ?? '');
  const [errors, setErrors] = useState<SymptomValidationError[]>([]);
  const [confirm, setConfirm] = useState(false);
  const [deleting, setDeleting] = useState(false);

  async function save() {
    const input = {
      date: parseUserDate(date) ?? '',
      time: parseUserTime(time) ?? '',
      pain,
      locations,
      locationNote: normalizeText(locationNote, 200),
      duration,
      symptoms: accompanying,
      symptomsNote: accompanying.includes('other') ? normalizeText(symptomsNote, 200) : undefined,
      notes: normalizeText(notes),
    };
    const current = now();
    const found = validateSymptomEntry(input, current);
    setErrors(found);
    if (found.length > 0) return false;
    await saveSymptom({ ...input, wellbeing: level }, existing?.id);
    return true;
  }

  async function remove() {
    if (!existing) return;
    setDeleting(true);
    try {
      await deleteSymptom(existing.id);
      setConfirm(false);
      if (router.canGoBack()) router.back();
    } finally {
      setDeleting(false);
    }
  }

  return (
    <FormScreen description={f.intro} onSave={save}>
      <Stack.Screen options={{ title: existing ? f.titleEdit : f.titleNew }} />
      <DateTimeFields
        date={date}
        time={time}
        onDateChange={setDate}
        onTimeChange={setTime}
        dateError={errors.includes('bad-date') ? f.errors['bad-date'] : errors.includes('future') ? f.errors.future : undefined}
        timeError={errors.includes('bad-time') ? f.errors['bad-time'] : undefined}
      />
      <ChipGroup
        label={f.pain}
        hint={f.painHint}
        options={[
          ...PAIN_VALUES.map((n) => ({ value: String(n), label: f.painValue(n) })),
          { value: 'none', label: f.painClear },
        ]}
        isSelected={(v) => (v === 'none' ? pain === undefined : Number(v) === pain)}
        onToggle={(v) => setPain(v === 'none' ? undefined : Number(v))}
        error={errors.includes('bad-pain') ? f.errors['bad-pain'] : undefined}
      />
      <ChipGroup
        label={f.locations}
        options={PAIN_LOCATIONS.map((l) => ({ value: l, label: t.locations[l] }))}
        isSelected={(l) => locations.includes(l)}
        onToggle={(l) => setLocations(toggle(locations, l))}
      />
      <TextField label={f.locationNote} value={locationNote} onChangeText={setLocationNote} maxLength={200} />
      <ChipGroup
        label={f.duration}
        options={SYMPTOM_DURATIONS.map((d) => ({ value: d, label: t.durations[d] }))}
        isSelected={(d) => d === duration}
        onToggle={(d) => setDuration(duration === d ? undefined : d)}
      />
      <ChipGroup
        label={f.symptoms}
        options={ACCOMPANYING_SYMPTOMS.map((s) => ({ value: s, label: t.accompanying[s] }))}
        isSelected={(s) => accompanying.includes(s)}
        onToggle={(s) => setAccompanying(toggle(accompanying, s))}
      />
      {accompanying.includes('other') ? (
        <TextField label={f.symptomsNote} value={symptomsNote} onChangeText={setSymptomsNote} maxLength={200} />
      ) : null}
      <AppText variant="label">{f.wellbeing}</AppText>
      <AppText variant="caption" color="textMuted">
        {f.wellbeingHint}
      </AppText>
      <ChoiceList
        label={f.wellbeing}
        mode="single"
        options={WELLBEING_LEVELS.map((l) => ({ value: l, label: uk.care.wellbeing.levels[l] }))}
        isSelected={(l) => l === level}
        onToggle={(l) => setLevel(level === l ? null : l)}
      />
      <TextField label={f.notes} value={notes} onChangeText={setNotes} multiline maxLength={2000} />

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
