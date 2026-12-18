import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { ChipGroup } from '@/components/health/ChipGroup';
import { dateText, stoneTitle } from '@/components/health/format';
import { DimensionFields, LocationFields } from '@/components/health/LocationFields';
import { FormScreen } from '@/components/profile/FormScreen';
import { AppText, Button, ChoiceList, ConfirmDialog, ErrorMessage, TextField } from '@/components/ui';
import { toInputValue } from '@/domain/format';
import { formatUserDate, parseUserDate } from '@/domain/localDate';
import { linkCandidates, normalizeLocation, parseDimensions, validateMeasurement, type MeasurementValidationError } from '@/domain/stones';
import { normalizeText } from '@/domain/validation';
import { uk } from '@/i18n/uk';
import { useCare } from '@/providers/CareProvider';
import { useHealth } from '@/providers/HealthProvider';
import {
  IMAGING_METHODS,
  LINK_CERTAINTIES,
  MAX_DIMENSIONS,
  type ImagingMethod,
  type LinkCertainty,
  type StoneLocation,
  type StoneMeasurementInput,
} from '@/types/health';

const h = uk.myHealth;
const t = h.stones.measurement;

const padDims = (values: number[]) =>
  Array.from({ length: MAX_DIMENSIONS }, (_, i) => (values[i] === undefined ? '' : toInputValue(values[i])));

/**
 * A measurement from a report. It is linked to a stone only when the user
 * picks the stone and confirms the link; the app never matches them itself.
 */
export default function MeasurementScreen() {
  const params = useLocalSearchParams<{ id?: string; stoneId?: string; examinationId?: string }>();
  const { stones, measurements, examinations, saveMeasurement, deleteMeasurement } = useHealth();
  const { today } = useCare();
  const existing = params.id ? measurements.find((m) => m.id === Number(params.id)) : undefined;
  const presetStone = params.stoneId ? stones.find((s) => s.id === Number(params.stoneId)) : undefined;
  const presetExam = params.examinationId ? examinations.find((e) => e.id === Number(params.examinationId)) : undefined;

  const [date, setDate] = useState(formatUserDate(existing?.date ?? presetExam?.date ?? today));
  const [method, setMethod] = useState<ImagingMethod | undefined>(
    existing?.method ?? (presetExam && presetExam.kind !== 'other' ? presetExam.kind : undefined),
  );
  const [dims, setDims] = useState<string[]>(padDims(existing?.dimensionsMm ?? []));
  const [location, setLocation] = useState<StoneLocation>(existing?.location ?? presetStone?.location ?? {});
  const [examinationId, setExaminationId] = useState<number | undefined>(existing?.examinationId ?? presetExam?.id);
  const [stoneId, setStoneId] = useState<number | undefined>(existing?.stoneId ?? presetStone?.id);
  const [certainty, setCertainty] = useState<LinkCertainty | undefined>(existing?.linkCertainty);
  const [note, setNote] = useState(existing?.note ?? '');
  const [errors, setErrors] = useState<(MeasurementValidationError | 'bad-dimension')[]>([]);
  /** Validated input waiting for the user to confirm the link. */
  const [pending, setPending] = useState<StoneMeasurementInput | null>(null);
  const [linking, setLinking] = useState(false);
  const [linkFailed, setLinkFailed] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const has = (e: MeasurementValidationError) => errors.includes(e);
  const candidates = linkCandidates({ location }, stones);
  const chosenStone = stones.find((s) => s.id === stoneId);

  async function confirmLink() {
    if (!pending) return;
    setLinking(true);
    setLinkFailed(false);
    try {
      await saveMeasurement(pending, existing?.id);
      setPending(null);
      if (router.canGoBack()) router.back();
    } catch {
      setLinkFailed(true);
    } finally {
      setLinking(false);
    }
  }

  async function save() {
    const parsedDate = parseUserDate(date);
    const parsed = parseDimensions(dims);
    const input: StoneMeasurementInput = {
      date: parsedDate ?? '',
      method,
      dimensionsMm: 'value' in parsed ? parsed.value : [],
      location: normalizeLocation(location),
      stoneId,
      linkCertainty: stoneId === undefined ? undefined : certainty,
      examinationId,
      note: normalizeText(note, 500),
    };
    const found = validateMeasurement(input, today);
    if ('error' in parsed && parsed.error === 'bad-dimension' && !found.includes('bad-dimension')) found.push('bad-dimension');
    if (!parsedDate && !found.includes('bad-date')) found.push('bad-date');
    if (stoneId !== undefined && !certainty && !found.includes('certainty-without-stone')) found.push('certainty-without-stone');
    setErrors(found);
    if (found.length > 0) return false;

    const linkChanged = stoneId !== existing?.stoneId || certainty !== existing?.linkCertainty;
    if (stoneId !== undefined && linkChanged) {
      // Saved only after the explicit confirmation in the dialog.
      setPending(input);
      return 'cancelled';
    }
    await saveMeasurement(input, existing?.id);
    return true;
  }

  async function remove() {
    if (!existing) return;
    setDeleting(true);
    try {
      await deleteMeasurement(existing.id);
      setConfirmDelete(false);
      if (router.canGoBack()) router.back();
    } finally {
      setDeleting(false);
    }
  }

  const dimsError = has('no-dimensions') ? t.errors['no-dimensions'] : errors.includes('bad-dimension') ? t.errors['bad-dimension'] : undefined;

  return (
    <FormScreen onSave={save}>
      <Stack.Screen options={{ title: existing ? t.titleEdit : t.titleNew }} />
      <TextField
        label={t.date}
        hint={h.dateHint}
        value={date}
        onChangeText={setDate}
        keyboardType="numbers-and-punctuation"
        maxLength={10}
        error={has('bad-date') ? t.errors['bad-date'] : has('future-date') ? t.errors['future-date'] : undefined}
      />
      <DimensionFields values={dims} onChange={setDims} error={dimsError} />
      <ChipGroup
        label={t.method}
        options={IMAGING_METHODS.map((m) => ({ value: m, label: h.methods[m] }))}
        isSelected={(m) => m === method}
        onToggle={(m) => setMethod(method === m ? undefined : m)}
      />
      <AppText variant="label">{t.location}</AppText>
      <LocationFields value={location} onChange={setLocation} />

      {examinations.length > 0 ? (
        <ChipGroup
          label={t.examination}
          options={[
            { value: 0, label: t.noExamination },
            ...examinations.map((e) => ({ value: e.id, label: `${h.examinations.kinds[e.kind]}, ${dateText(e.date)}` })),
          ]}
          isSelected={(v) => (v === 0 ? examinationId === undefined : v === examinationId)}
          onToggle={(v) => setExaminationId(v === 0 ? undefined : v)}
        />
      ) : null}

      <AppText variant="label">{t.link}</AppText>
      <AppText variant="caption" color="textMuted">
        {t.linkHint}
      </AppText>
      <ChoiceList
        label={t.link}
        mode="single"
        options={[
          { value: 'none', label: t.noLink },
          ...candidates.map((s) => ({ value: String(s.id), label: stoneTitle(s, stones), description: h.statuses[s.status] })),
        ]}
        isSelected={(v) => (v === 'none' ? stoneId === undefined : Number(v) === stoneId)}
        onToggle={(v) => {
          setStoneId(v === 'none' ? undefined : Number(v));
          if (v === 'none') setCertainty(undefined);
        }}
      />
      {stoneId !== undefined ? (
        <>
          <AppText variant="label">{t.linkCertainty}</AppText>
          <ChoiceList
            label={t.linkCertainty}
            mode="single"
            options={LINK_CERTAINTIES.map((c) => ({ value: c, label: h.certainty[c] }))}
            isSelected={(c) => c === certainty}
            onToggle={(c) => setCertainty(c)}
          />
          {has('certainty-without-stone') ? (
            <AppText variant="caption" color="danger">
              {t.errors['certainty-without-stone']}
            </AppText>
          ) : null}
        </>
      ) : null}

      <TextField label={t.note} value={note} onChangeText={setNote} multiline maxLength={500} />

      {existing ? <Button label={t.delete} variant="danger" onPress={() => setConfirmDelete(true)} /> : null}
      {linkFailed ? <ErrorMessage message={uk.forms.saveError} /> : null}
      <ConfirmDialog
        visible={pending !== null}
        title={t.confirmTitle}
        message={
          chosenStone && certainty
            ? t.confirmMessage(stoneTitle(chosenStone, stones), h.certaintyShort[certainty])
            : t.confirmTitle
        }
        confirmLabel={t.confirm}
        loading={linking}
        onConfirm={confirmLink}
        onCancel={() => setPending(null)}
      />
      <ConfirmDialog
        visible={confirmDelete}
        title={t.deleteTitle}
        message={t.deleteMessage}
        confirmLabel={t.delete}
        destructive
        loading={deleting}
        onConfirm={remove}
        onCancel={() => setConfirmDelete(false)}
      />
    </FormScreen>
  );
}

