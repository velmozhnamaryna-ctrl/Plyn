import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { ChipGroup } from '@/components/health/ChipGroup';
import { DimensionFields, LocationFields } from '@/components/health/LocationFields';
import { FormScreen } from '@/components/profile/FormScreen';
import { AppText, Button, ChoiceList, ConfirmDialog, TextField } from '@/components/ui';
import { formatUserDate, parseUserDate } from '@/domain/localDate';
import { normalizeLocation, parseDimensions, validateStone, type StoneValidationError } from '@/domain/stones';
import { normalizeText } from '@/domain/validation';
import { uk } from '@/i18n/uk';
import { useCare } from '@/providers/CareProvider';
import { useHealth } from '@/providers/HealthProvider';
import {
  COMPOSITION_SOURCES,
  IMAGING_METHODS,
  MAX_DIMENSIONS,
  STONE_STATUSES,
  type CompositionSource,
  type ImagingMethod,
  type StoneLocation,
  type StoneStatus,
} from '@/types/health';
import { STONE_TYPES, type StoneType } from '@/types/profile';

const h = uk.myHealth;
const f = h.stones.form;

/** Optional date field: '' → undefined, bad text → null. */
const optionalDate = (text: string) => (text.trim() === '' ? undefined : parseUserDate(text));

/** Add or edit a stone card. Unknown values stay empty; nothing is inferred. */
export default function StoneEditScreen() {
  const params = useLocalSearchParams<{ id?: string }>();
  const { stones, saveStone, saveMeasurement, deleteStone } = useHealth();
  const { today } = useCare();
  const existing = params.id ? stones.find((s) => s.id === Number(params.id)) : undefined;

  const [label, setLabel] = useState(existing?.label ?? '');
  const [detectedOn, setDetectedOn] = useState(existing?.detectedOn ? formatUserDate(existing.detectedOn) : '');
  const [location, setLocation] = useState<StoneLocation>(existing?.location ?? {});
  const [dims, setDims] = useState<string[]>(Array.from({ length: MAX_DIMENSIONS }, () => ''));
  const [method, setMethod] = useState<ImagingMethod | undefined>();
  const [types, setTypes] = useState<StoneType[]>(existing?.composition.types ?? []);
  const [unknownComposition, setUnknownComposition] = useState(existing?.composition.unknown ?? false);
  const [source, setSource] = useState<CompositionSource | undefined>(existing?.composition.source);
  const [sourceNote, setSourceNote] = useState(existing?.composition.sourceNote ?? '');
  const [status, setStatus] = useState<StoneStatus | undefined>(existing?.status);
  const [statusDate, setStatusDate] = useState(existing?.statusDate ? formatUserDate(existing.statusDate) : '');
  const [notes, setNotes] = useState(existing?.notes ?? '');
  const [errors, setErrors] = useState<(StoneValidationError | 'status' | 'dims' | 'dims-date')[]>([]);
  const [confirm, setConfirm] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const has = (e: (typeof errors)[number]) => errors.includes(e);
  const hasComposition = types.length > 0 || unknownComposition;

  async function save() {
    const detected = optionalDate(detectedOn);
    const statusOn = optionalDate(statusDate);
    const wantsMeasurement = !existing && dims.some((d) => d.trim() !== '');
    const parsedDims = wantsMeasurement ? parseDimensions(dims) : undefined;
    const input = {
      label: normalizeText(label, 80),
      detectedOn: detected ?? undefined,
      location: normalizeLocation(location),
      composition: {
        types,
        unknown: unknownComposition,
        source: hasComposition ? source : undefined,
        sourceNote: hasComposition ? normalizeText(sourceNote, 200) : undefined,
      },
      status: status ?? 'unknown',
      statusDate: statusOn ?? undefined,
      notes: normalizeText(notes),
    };
    const found: (typeof errors)[number][] = validateStone(input, today);
    if (detected === null && !found.includes('bad-detected-date')) found.push('bad-detected-date');
    if (statusOn === null && !found.includes('bad-status-date')) found.push('bad-status-date');
    if (!status) found.push('status');
    if (parsedDims && 'error' in parsedDims) found.push('dims');
    if (wantsMeasurement && !detected) found.push('dims-date');
    setErrors(found);
    if (found.length > 0) return false;

    const id = await saveStone(input, existing?.id);
    if (parsedDims && 'value' in parsedDims && detected) {
      // Entered on the stone's own form, so it belongs to this stone.
      await saveMeasurement({
        date: detected,
        method,
        dimensionsMm: parsedDims.value,
        location: input.location,
        stoneId: id,
        linkCertainty: 'confirmed',
      });
    }
    return true;
  }

  async function remove() {
    if (!existing) return;
    setDeleting(true);
    try {
      await deleteStone(existing.id);
      setConfirm(false);
      router.dismissTo('/health/stones');
    } finally {
      setDeleting(false);
    }
  }

  return (
    <FormScreen description={f.intro} onSave={save}>
      <Stack.Screen options={{ title: existing ? f.titleEdit : f.titleNew }} />
      <TextField label={f.label} hint={f.labelHint} value={label} onChangeText={setLabel} maxLength={80} />
      <TextField
        label={f.detectedOn}
        hint={h.dateOptionalHint}
        value={detectedOn}
        onChangeText={setDetectedOn}
        keyboardType="numbers-and-punctuation"
        maxLength={10}
        error={has('bad-detected-date') ? f.errors['bad-detected-date'] : has('future-detected-date') ? f.errors['future-detected-date'] : undefined}
      />
      <LocationFields value={location} onChange={setLocation} />

      {!existing ? (
        <>
          <AppText variant="label">{f.firstMeasurement}</AppText>
          <AppText variant="caption" color="textMuted">
            {f.firstMeasurementHint}
          </AppText>
          <DimensionFields
            values={dims}
            onChange={setDims}
            error={has('dims') ? h.stones.measurement.errors['bad-dimension'] : has('dims-date') ? f.firstMeasurementNeedsDate : undefined}
          />
          <ChipGroup
            label={f.method}
            options={IMAGING_METHODS.map((m) => ({ value: m, label: h.methods[m] }))}
            isSelected={(m) => m === method}
            onToggle={(m) => setMethod(method === m ? undefined : m)}
          />
        </>
      ) : null}

      <ChipGroup
        label={f.composition}
        options={[
          ...STONE_TYPES.map((type) => ({ value: type as string, label: uk.options.stoneTypes[type] })),
          { value: 'unknown', label: f.compositionUnknown },
        ]}
        isSelected={(v) => (v === 'unknown' ? unknownComposition : types.includes(v as StoneType))}
        onToggle={(v) => {
          if (v === 'unknown') {
            setUnknownComposition(!unknownComposition);
            setTypes([]);
          } else {
            setUnknownComposition(false);
            setTypes(types.includes(v as StoneType) ? types.filter((x) => x !== v) : [...types, v as StoneType]);
          }
        }}
        error={has('composition-conflict') ? f.errors['composition-conflict'] : undefined}
      />
      {hasComposition ? (
        <>
          <ChipGroup
            label={f.compositionSource}
            options={COMPOSITION_SOURCES.map((s) => ({ value: s, label: h.compositionSources[s] }))}
            isSelected={(s) => s === source}
            onToggle={(s) => setSource(source === s ? undefined : s)}
          />
          <TextField label={f.compositionSourceNote} value={sourceNote} onChangeText={setSourceNote} maxLength={200} />
        </>
      ) : null}

      <AppText variant="label">{f.status}</AppText>
      <ChoiceList
        label={f.status}
        mode="single"
        options={STONE_STATUSES.map((s) => ({ value: s, label: h.statuses[s] }))}
        isSelected={(s) => s === status}
        onToggle={(s) => setStatus(s)}
      />
      {has('status') ? (
        <AppText variant="caption" color="danger">
          {f.statusRequired}
        </AppText>
      ) : null}
      <TextField
        label={f.statusDate}
        hint={h.dateOptionalHint}
        value={statusDate}
        onChangeText={setStatusDate}
        keyboardType="numbers-and-punctuation"
        maxLength={10}
        error={has('bad-status-date') ? f.errors['bad-status-date'] : undefined}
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
