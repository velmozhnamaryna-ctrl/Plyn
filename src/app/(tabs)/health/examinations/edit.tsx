import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { ChipGroup } from '@/components/health/ChipGroup';
import { stoneTitle } from '@/components/health/format';
import { FormScreen } from '@/components/profile/FormScreen';
import { AppText, Button, ConfirmDialog, Notice, TextField } from '@/components/ui';
import { examinationKindFor, validateExamination, type RecordValidationError } from '@/domain/healthRecords';
import { formatUserDate, parseUserDate } from '@/domain/localDate';
import { normalizeText } from '@/domain/validation';
import { uk } from '@/i18n/uk';
import { useCare } from '@/providers/CareProvider';
import { useHealth } from '@/providers/HealthProvider';
import { EXAMINATION_KINDS, type ExaminationKind } from '@/types/health';

const h = uk.myHealth;
const t = h.examinations;
const f = t.form;

/** Add or edit an examination; can start from a past planned appointment. */
export default function ExaminationEditScreen() {
  const params = useLocalSearchParams<{ id?: string; appointmentId?: string }>();
  const { examinations, stones, saveExamination, deleteExamination } = useHealth();
  const { appointments, today } = useCare();
  const existing = params.id ? examinations.find((e) => e.id === Number(params.id)) : undefined;
  const appointment = params.appointmentId ? appointments.find((a) => a.id === Number(params.appointmentId)) : undefined;

  const [kind, setKind] = useState<ExaminationKind | undefined>(existing?.kind ?? (appointment && examinationKindFor(appointment)));
  const [kindNote, setKindNote] = useState(existing?.kindNote ?? appointment?.title ?? '');
  const [date, setDate] = useState(formatUserDate(existing?.date ?? appointment?.date ?? today));
  const [facility, setFacility] = useState(existing?.facility ?? appointment?.location ?? '');
  const [conclusion, setConclusion] = useState(existing?.conclusion ?? '');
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
      facility: normalizeText(facility, 200),
      conclusion: normalizeText(conclusion, 4000),
      doctorRecommendations: normalizeText(recommendations, 4000),
      notes: normalizeText(notes),
      stoneIds,
      appointmentId: existing?.appointmentId ?? appointment?.id,
    };
    const found: (RecordValidationError | 'kind')[] = validateExamination(input, today);
    if (!parsedDate && !found.includes('bad-date')) found.push('bad-date');
    if (!kind) found.push('kind');
    setErrors(found);
    if (found.length > 0) return false;
    await saveExamination(input, existing?.id);
    return true;
  }

  async function remove() {
    if (!existing) return;
    setDeleting(true);
    try {
      await deleteExamination(existing.id);
      setConfirm(false);
      router.dismissTo('/health/examinations');
    } finally {
      setDeleting(false);
    }
  }

  return (
    <FormScreen onSave={save}>
      <Stack.Screen options={{ title: existing ? f.titleEdit : f.titleNew }} />
      <ChipGroup
        label={f.kind}
        options={EXAMINATION_KINDS.map((k) => ({ value: k, label: t.kinds[k] }))}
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
      <TextField label={f.facility} value={facility} onChangeText={setFacility} maxLength={200} />
      <TextField label={f.conclusion} hint={f.conclusionHint} value={conclusion} onChangeText={setConclusion} multiline maxLength={4000} />
      <TextField label={f.doctorRecommendations} value={recommendations} onChangeText={setRecommendations} multiline maxLength={4000} />
      {stones.length > 0 ? (
        <ChipGroup
          label={f.stones}
          options={stones.map((s) => ({ value: s.id, label: stoneTitle(s, stones) }))}
          isSelected={(id) => stoneIds.includes(id)}
          onToggle={(id) => setStoneIds(stoneIds.includes(id) ? stoneIds.filter((x) => x !== id) : [...stoneIds, id])}
        />
      ) : (
        <AppText variant="caption" color="textMuted">
          {f.stonesEmpty}
        </AppText>
      )}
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
