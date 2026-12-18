import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { ChipGroup } from '@/components/health/ChipGroup';
import { FormScreen } from '@/components/profile/FormScreen';
import { Button, ConfirmDialog, Notice, TextField } from '@/components/ui';
import { DEFAULT_SPECIMEN, validateIndicator, type LabIndicatorValidationError } from '@/domain/labs';
import { normalizeText } from '@/domain/validation';
import { uk } from '@/i18n/uk';
import { useHealth } from '@/providers/HealthProvider';
import { LAB_CATEGORIES, SPECIMEN_TYPES, type LabCategory, type SpecimenType } from '@/types/health';

const t = uk.myHealth.labs;
const f = t.indicatorForm;

/** The user's own indicator, or editing any indicator's name and specimen. */
export default function IndicatorEditScreen() {
  const params = useLocalSearchParams<{ id?: string }>();
  const { indicators, labResults, saveIndicator, deleteIndicator } = useHealth();
  const existing = params.id ? indicators.find((i) => i.id === Number(params.id)) : undefined;
  // Results keep their meaning: the specimen and category are fixed once there are results.
  const locked = existing !== undefined && labResults.some((r) => r.indicatorId === existing.id);

  const [name, setName] = useState(existing?.name ?? '');
  const [category, setCategory] = useState<LabCategory>(existing?.category ?? 'other');
  const [specimen, setSpecimen] = useState<SpecimenType | undefined>(existing?.specimen);
  const [errors, setErrors] = useState<LabIndicatorValidationError[]>([]);
  const [confirm, setConfirm] = useState(false);
  const [deleting, setDeleting] = useState(false);

  async function save() {
    const input = {
      name: normalizeText(name, 120) ?? '',
      category: locked && existing ? existing.category : category,
      specimen: locked && existing ? existing.specimen : specimen,
      catalogKey: existing?.catalogKey,
    };
    const found = validateIndicator(input, indicators, existing?.id);
    setErrors(found);
    if (found.length > 0) return false;
    await saveIndicator(input, existing?.id);
    return true;
  }

  async function remove() {
    if (!existing) return;
    setDeleting(true);
    try {
      await deleteIndicator(existing.id);
      setConfirm(false);
      router.dismissTo('/health/labs');
    } finally {
      setDeleting(false);
    }
  }

  return (
    <FormScreen description={existing ? undefined : f.intro} onSave={save}>
      <Stack.Screen options={{ title: existing ? f.titleEdit : f.titleNew }} />
      <TextField
        label={f.name}
        value={name}
        onChangeText={setName}
        maxLength={120}
        error={errors[0] ? f.errors[errors[0]] : undefined}
      />
      {locked ? <Notice>{f.locked}</Notice> : null}
      {locked ? null : (
        <>
          <ChipGroup
            label={f.category}
            options={LAB_CATEGORIES.map((c) => ({ value: c, label: t.categories[c] }))}
            isSelected={(c) => c === category}
            onToggle={(c) => {
              setCategory(c);
              if (!specimen) setSpecimen(DEFAULT_SPECIMEN[c]);
            }}
          />
          <ChipGroup
            label={f.specimen}
            options={SPECIMEN_TYPES.map((s) => ({ value: s, label: t.specimens[s] }))}
            isSelected={(s) => s === specimen}
            onToggle={(s) => setSpecimen(specimen === s ? undefined : s)}
          />
        </>
      )}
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
