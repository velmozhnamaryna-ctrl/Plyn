import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { ChipGroup } from '@/components/health/ChipGroup';
import { FormScreen } from '@/components/profile/FormScreen';
import { AppText, Button, ConfirmDialog, TextField } from '@/components/ui';
import {
  catalogKeyOf,
  DEFAULT_SPECIMEN,
  LAB_CATALOG,
  parseLabValue,
  resultsOf,
  UNIT_SUGGESTIONS,
  validateLabResult,
  type LabResultValidationError,
} from '@/domain/labs';
import { formatUserDate, parseUserDate } from '@/domain/localDate';
import { normalizeText } from '@/domain/validation';
import { uk } from '@/i18n/uk';
import { useCare } from '@/providers/CareProvider';
import { useHealth } from '@/providers/HealthProvider';
import { LAB_CATEGORIES, type LabCategory } from '@/types/health';

const h = uk.myHealth;
const t = h.labs;
const f = t.form;

/** Choice of indicator: an existing one, or a catalogue name to create on save. */
type Pick = { kind: 'indicator'; id: number } | { kind: 'catalog'; key: string };

/**
 * One result exactly as on the lab form: value text, unit and the lab's own
 * reference range. Nothing is converted, compared or flagged.
 */
export default function LabResultScreen() {
  const params = useLocalSearchParams<{ id?: string; indicatorId?: string }>();
  const { indicators, labResults, saveIndicator, saveLabResult, deleteLabResult } = useHealth();
  const { today } = useCare();
  const existing = params.id ? labResults.find((r) => r.id === Number(params.id)) : undefined;
  const initialIndicator = indicators.find((i) => i.id === (existing?.indicatorId ?? Number(params.indicatorId)));

  const [category, setCategory] = useState<LabCategory>(initialIndicator?.category ?? 'blood');
  const [pick, setPick] = useState<Pick | undefined>(initialIndicator ? { kind: 'indicator', id: initialIndicator.id } : undefined);
  const [date, setDate] = useState(formatUserDate(existing?.date ?? today));
  const [value, setValue] = useState(existing?.value.raw ?? '');
  const lastUnit = initialIndicator ? resultsOf(initialIndicator.id, labResults)[0]?.unit : undefined;
  const [unit, setUnit] = useState(existing?.unit ?? lastUnit ?? '');
  const [reference, setReference] = useState(existing?.referenceRange ?? '');
  const [laboratory, setLaboratory] = useState(existing?.laboratory ?? '');
  const [doctorComment, setDoctorComment] = useState(existing?.doctorComment ?? '');
  const [notes, setNotes] = useState(existing?.notes ?? '');
  const [errors, setErrors] = useState<(LabResultValidationError | 'indicator')[]>([]);
  const [confirm, setConfirm] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const inCategory = indicators.filter((i) => i.category === category);
  const usedKeys = new Set(inCategory.map((i) => i.catalogKey));
  const catalog = LAB_CATALOG[category].map((k) => catalogKeyOf(category, k)).filter((k) => !usedKeys.has(k));
  const pickKey = (p: Pick | undefined) => (p ? (p.kind === 'indicator' ? `i${p.id}` : `c${p.key}`) : '');
  const has = (e: LabResultValidationError) => errors.includes(e);

  async function save() {
    const parsedDate = parseUserDate(date);
    const found: (LabResultValidationError | 'indicator')[] = validateLabResult({ date: parsedDate ?? '', valueText: value }, today);
    if (!pick) found.push('indicator');
    setErrors(found);
    const parsedValue = parseLabValue(value);
    if (found.length > 0 || !pick || !parsedDate || !parsedValue) return false;

    const fromCatalog = pick.kind === 'catalog' ? indicators.find((i) => i.catalogKey === pick.key) : undefined;
    const indicatorId =
      pick.kind === 'indicator'
        ? pick.id
        : (fromCatalog?.id ??
          (await saveIndicator({
            name: t.catalog[pick.key] ?? pick.key,
            category,
            specimen: DEFAULT_SPECIMEN[category],
            catalogKey: pick.key,
          })));
    await saveLabResult(
      {
        indicatorId,
        date: parsedDate,
        value: parsedValue,
        unit: normalizeText(unit, 40),
        referenceRange: normalizeText(reference, 80),
        laboratory: normalizeText(laboratory, 120),
        doctorComment: normalizeText(doctorComment),
        notes: normalizeText(notes),
      },
      existing?.id,
    );
    return true;
  }

  async function remove() {
    if (!existing) return;
    setDeleting(true);
    try {
      await deleteLabResult(existing.id);
      setConfirm(false);
      if (router.canGoBack()) router.back();
    } finally {
      setDeleting(false);
    }
  }

  return (
    <FormScreen onSave={save}>
      <Stack.Screen options={{ title: existing ? f.titleEdit : f.titleNew }} />
      {existing && initialIndicator ? (
        <AppText variant="heading">{initialIndicator.name}</AppText>
      ) : (
        <>
          <ChipGroup
            label={t.chooseCategory}
            options={LAB_CATEGORIES.map((c) => ({ value: c, label: t.categories[c] }))}
            isSelected={(c) => c === category}
            onToggle={(c) => {
              setCategory(c);
              setPick(undefined);
            }}
          />
          <ChipGroup
            label={t.chooseIndicator}
            options={[
              ...inCategory.map((i) => ({ value: pickKey({ kind: 'indicator', id: i.id }), label: i.name })),
              ...catalog.map((k) => ({ value: pickKey({ kind: 'catalog', key: k }), label: t.catalog[k] ?? k })),
            ]}
            isSelected={(v) => v === pickKey(pick)}
            onToggle={(v) => {
              const next: Pick = v.startsWith('i') ? { kind: 'indicator', id: Number(v.slice(1)) } : { kind: 'catalog', key: v.slice(1) };
              setPick(next);
              if (next.kind === 'indicator' && unit === '') setUnit(resultsOf(next.id, labResults)[0]?.unit ?? '');
            }}
            error={errors.includes('indicator') ? f.indicatorRequired : undefined}
          />
          <Button label={t.newIndicator} variant="ghost" onPress={() => router.push('/health/labs/indicator')} />
        </>
      )}

      <TextField
        label={f.date}
        hint={h.dateHint}
        value={date}
        onChangeText={setDate}
        keyboardType="numbers-and-punctuation"
        maxLength={10}
        error={has('bad-date') ? f.errors['bad-date'] : has('future-date') ? f.errors['future-date'] : undefined}
      />
      <TextField
        label={f.value}
        hint={f.valueHint}
        value={value}
        onChangeText={setValue}
        maxLength={60}
        error={has('value-required') ? f.errors['value-required'] : has('value-too-long') ? f.errors['value-too-long'] : undefined}
      />
      <TextField label={f.unit} hint={f.unitHint} value={unit} onChangeText={setUnit} maxLength={40} />
      <ChipGroup
        label={f.unitSuggestions}
        options={UNIT_SUGGESTIONS.map((u) => ({ value: u as string, label: u }))}
        isSelected={(u) => u === unit.trim()}
        onToggle={(u) => setUnit(u === unit.trim() ? '' : u)}
      />
      <TextField label={f.reference} hint={f.referenceHint} value={reference} onChangeText={setReference} maxLength={80} />
      <TextField label={f.laboratory} value={laboratory} onChangeText={setLaboratory} maxLength={120} />
      <TextField label={f.doctorComment} value={doctorComment} onChangeText={setDoctorComment} multiline maxLength={2000} />
      <TextField label={f.notes} value={notes} onChangeText={setNotes} multiline maxLength={2000} />
      <AppText variant="caption" color="textMuted">
        {t.noInterpretation}
      </AppText>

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
