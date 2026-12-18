import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { ChipGroup } from '@/components/health/ChipGroup';
import { stoneTitle } from '@/components/health/format';
import { FormScreen } from '@/components/profile/FormScreen';
import { AppText, Button, ConfirmDialog, Notice, TextField } from '@/components/ui';
import { validateProcedure, type RecordValidationError } from '@/domain/healthRecords';
import { formatUserDate, parseUserDate } from '@/domain/localDate';
import { normalizeText } from '@/domain/validation';
import { uk } from '@/i18n/uk';
import { useCare } from '@/providers/CareProvider';
import { useHealth } from '@/providers/HealthProvider';
import { BODY_SIDES, PROCEDURE_KINDS, type BodySide, type ProcedureKind } from '@/types/health';

const h = uk.myHealth;
const t = h.treatment;
const f = t.form;

/** A procedure from the history. A stone's status is never changed by it. */
export default function ProcedureScreen() {
  const params = useLocalSearchParams<{ id?: string }>();
  const { procedures, stones, saveProcedure, deleteProcedure } = useHealth();
  const { today } = useCare();
  const existing = params.id ? procedures.find((p) => p.id === Number(params.id)) : undefined;

  const [kind, setKind] = useState<ProcedureKind | undefined>(existing?.kind);
  const [kindNote, setKindNote] = useState(existing?.kindNote ?? '');
  const [date, setDate] = useState(existing ? formatUserDate(existing.date) : '');
  const [side, setSide] = useState<BodySide | undefined>(existing?.side);
  const [facility, setFacility] = useState(existing?.facility ?? '');
  const [result, setResult] = useState(existing?.result ?? '');
  const [recommendations, setRecommendations] = useState(existing?.doctorRecommendations ?? '');
  const [notes, setNotes] = useState(existing?.notes ?? '');
  const [stoneIds, setStoneIds] = useState<number[]>(existing?.stoneIds ?? []);
  const [errors, setErrors] = useState<(RecordValidationError | 'kind')[]>([]);
  const [confirm, setConfirm] = useState(false);
  const [deleting, setDeleting] = useState(false);

  async function save() {
    const parsedDate = parseUserDate(date);
    const input = {
      kind: kind ?? 'other',
      kindNote: normalizeText(kindNote, 120),
      date: parsedDate ?? '',
      side,
      facility: normalizeText(facility, 200),
      result: normalizeText(result, 4000),
      doctorRecommendations: normalizeText(recommendations, 4000),
      notes: normalizeText(notes),
      stoneIds,
    };
    const found: (RecordValidationError | 'kind')[] = validateProcedure(input, today);
    if (!parsedDate && !found.includes('bad-date')) found.push('bad-date');
    if (!kind) found.push('kind');
    setErrors(found);
    if (found.length > 0) return false;
    await saveProcedure(input, existing?.id);
    return true;
  }

  async function remove() {
    if (!existing) return;
    setDeleting(true);
    try {
      await deleteProcedure(existing.id);
      setConfirm(false);
      if (router.canGoBack()) router.back();
    } finally {
      setDeleting(false);
    }
  }

  return (
    <FormScreen onSave={save}>
      <Stack.Screen options={{ title: existing ? f.titleEdit : f.titleNew }} />
      <ChipGroup
        label={f.kind}
        options={PROCEDURE_KINDS.map((k) => ({ value: k, label: t.kinds[k] }))}
        isSelected={(k) => k === kind}
        onToggle={(k) => setKind(k)}
        error={errors.includes('kind') ? f.kindRequired : undefined}
      />
      <TextField label={f.kindNote} hint={f.kindNoteHint} value={kindNote} onChangeText={setKindNote} maxLength={120} />
      <TextField
        label={f.date}
        hint={h.dateHint}
        value={date}
        onChangeText={setDate}
        keyboardType="numbers-and-punctuation"
        maxLength={10}
        error={errors.includes('bad-date') ? h.badDate : errors.includes('future-date') ? h.futureDate : undefined}
      />
      <ChipGroup
        label={f.side}
        options={BODY_SIDES.map((s) => ({ value: s, label: h.side[s] }))}
        isSelected={(s) => s === side}
        onToggle={(s) => setSide(side === s ? undefined : s)}
      />
      <TextField label={f.facility} value={facility} onChangeText={setFacility} maxLength={200} />
      <TextField label={f.result} hint={f.resultHint} value={result} onChangeText={setResult} multiline maxLength={4000} />
      <TextField label={f.doctorRecommendations} value={recommendations} onChangeText={setRecommendations} multiline maxLength={4000} />
      {stones.length > 0 ? (
        <>
          <ChipGroup
            label={f.stones}
            options={stones.map((s) => ({ value: s.id, label: stoneTitle(s, stones) }))}
            isSelected={(id) => stoneIds.includes(id)}
            onToggle={(id) => setStoneIds(stoneIds.includes(id) ? stoneIds.filter((x) => x !== id) : [...stoneIds, id])}
          />
          <AppText variant="caption" color="textMuted">
            {f.stonesHint}
          </AppText>
        </>
      ) : null}
      <TextField label={f.notes} value={notes} onChangeText={setNotes} multiline maxLength={2000} />
      <AppText variant="label">{h.attachments.title}</AppText>
      <Notice>{h.attachments.unavailable}</Notice>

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
