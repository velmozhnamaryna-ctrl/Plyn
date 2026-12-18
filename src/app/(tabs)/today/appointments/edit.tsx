import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { DateTimeFields } from '@/components/care/DateTimeFields';
import { FormScreen } from '@/components/profile/FormScreen';
import { AppText, Button, ChoiceList, ConfirmDialog, Notice, TextField } from '@/components/ui';
import { formatUserDate, parseUserDate, parseUserTime } from '@/domain/localDate';
import { normalizeText } from '@/domain/validation';
import { uk } from '@/i18n/uk';
import { useCare } from '@/providers/CareProvider';
import {
  APPOINTMENT_KINDS,
  APPOINTMENT_REMINDER_OFFSETS,
  type AppointmentKind,
  type AppointmentReminderOffset,
} from '@/types/care';

const t = uk.care.appointments;
const f = t.form;
const offsetKey = (o: AppointmentReminderOffset) => (o === null ? 'none' : (String(o) as '60' | '180' | '1440' | '2880'));

/** Add or edit an examination or a visit. Nothing is scheduled automatically. */
export default function AppointmentEditScreen() {
  const params = useLocalSearchParams<{ id?: string }>();
  const { appointments, reminders, today, saveAppointment, deleteAppointment } = useCare();
  const existing = params.id ? appointments.find((a) => a.id === Number(params.id)) : undefined;

  const [kind, setKind] = useState<AppointmentKind | null>(existing?.kind ?? null);
  const [title, setTitle] = useState(existing?.title ?? '');
  const [date, setDate] = useState(formatUserDate(existing?.date ?? today));
  const [time, setTime] = useState(existing?.time ?? '');
  const [location, setLocation] = useState(existing?.location ?? '');
  const [notes, setNotes] = useState(existing?.notes ?? '');
  const [offset, setOffset] = useState<AppointmentReminderOffset>(existing?.reminderOffsetMin ?? null);
  const [checked, setChecked] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const parsedDate = parseUserDate(date);
  const parsedTime = time.trim() === '' ? undefined : parseUserTime(time);

  async function save() {
    setChecked(true);
    if (!kind || !parsedDate || parsedTime === null) return false;
    await saveAppointment(
      {
        kind,
        title: normalizeText(title, 120),
        date: parsedDate,
        time: parsedTime,
        location: normalizeText(location, 200),
        notes: normalizeText(notes),
        reminderOffsetMin: offset,
      },
      existing?.id,
    );
    return true;
  }

  async function remove() {
    if (!existing) return;
    setDeleting(true);
    try {
      await deleteAppointment(existing.id);
      setConfirm(false);
      if (router.canGoBack()) router.back();
    } finally {
      setDeleting(false);
    }
  }

  return (
    <FormScreen onSave={save}>
      <AppText variant="label">{f.kind}</AppText>
      <ChoiceList
        label={f.kind}
        mode="single"
        options={APPOINTMENT_KINDS.map((k) => ({ value: k, label: t.kinds[k] }))}
        isSelected={(v) => v === kind}
        onToggle={(v) => setKind(v)}
      />
      {checked && !kind ? (
        <AppText variant="caption" color="danger">
          {f.kindRequired}
        </AppText>
      ) : null}
      <TextField label={f.title} hint={f.titleHint} value={title} onChangeText={setTitle} maxLength={120} />
      <DateTimeFields
        date={date}
        time={time}
        onDateChange={setDate}
        onTimeChange={setTime}
        timeHint={f.timeHint}
        dateError={checked && !parsedDate ? f.badDate : undefined}
        timeError={checked && parsedTime === null ? f.badTime : undefined}
      />
      <TextField label={f.location} value={location} onChangeText={setLocation} maxLength={200} />
      <TextField label={f.notes} hint={f.notesHint} value={notes} onChangeText={setNotes} multiline maxLength={2000} />

      <AppText variant="label">{f.reminder}</AppText>
      <ChoiceList
        label={f.reminder}
        mode="single"
        options={APPOINTMENT_REMINDER_OFFSETS.map((o) => ({ value: offsetKey(o), label: f.offsets[offsetKey(o)] }))}
        isSelected={(v) => v === offsetKey(offset)}
        onToggle={(v) => setOffset(v === 'none' ? null : (Number(v) as AppointmentReminderOffset))}
      />
      {offset !== null && time.trim() === '' ? (
        <AppText variant="caption" color="textMuted">
          {f.reminderNoTime}
        </AppText>
      ) : null}
      {offset !== null && !reminders.appointments.enabled ? <Notice>{f.reminderDisabled}</Notice> : null}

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
