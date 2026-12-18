import type { SqlExecutor } from '@/data/db/executor';
import { normalizeTimes, normalizeWeekdays } from '@/domain/medications';
import {
  DOSE_UNITS,
  MEDICATION_FORMS,
  RECORDED_DOSE_STATUSES,
  type LocalDate,
  type LocalTime,
  type Medication,
  type MedicationFrequency,
  type MedicationInput,
  type MedicationLog,
  type RecordedDoseStatus,
  type Weekday,
} from '@/types/care';

import { nullable, opt, optEnum, parseJson } from './rowHelpers';

interface MedicationRow {
  id: number;
  name: string;
  dose_amount: string | null;
  dose_unit: string | null;
  form: string | null;
  frequency_kind: string;
  interval_days: number | null;
  weekdays: string | null;
  start_date: string;
  end_date: string | null;
  doctor_instructions: string | null;
  notes: string | null;
  reminders_enabled: number;
}

function toFrequency(row: MedicationRow): MedicationFrequency {
  if (row.frequency_kind === 'interval' && row.interval_days !== null && row.interval_days >= 2) {
    return { kind: 'interval', days: row.interval_days };
  }
  if (row.frequency_kind === 'weekdays') {
    const parsed = parseJson(row.weekdays);
    const days = Array.isArray(parsed)
      ? parsed.filter((d): d is Weekday => Number.isInteger(d) && d >= 1 && d <= 7)
      : [];
    if (days.length > 0) return { kind: 'weekdays', days: normalizeWeekdays(days) };
  }
  return { kind: 'daily' };
}

export interface MedicationRepository {
  list(): Promise<Medication[]>;
  save(input: MedicationInput, id?: number): Promise<Medication>;
  remove(id: number): Promise<void>;
  logsInRange(from: LocalDate, to: LocalDate): Promise<MedicationLog[]>;
  /** `null` clears the mark (back to planned / not marked). */
  setStatus(medicationId: number, date: LocalDate, time: LocalTime, status: RecordedDoseStatus | null): Promise<void>;
}

export function createMedicationRepository(db: SqlExecutor, now: () => number = Date.now): MedicationRepository {
  const list = async () => {
    const rows = await db.getAllAsync<MedicationRow>('SELECT * FROM medications ORDER BY name COLLATE NOCASE, id', []);
    const times = await db.getAllAsync<{ medication_id: number; local_time: string }>(
      'SELECT medication_id, local_time FROM medication_schedules ORDER BY local_time',
      [],
    );
    return rows.map(
      (row): Medication => ({
        id: row.id,
        name: row.name,
        doseAmount: opt(row.dose_amount),
        doseUnit: optEnum(DOSE_UNITS, row.dose_unit),
        form: optEnum(MEDICATION_FORMS, row.form),
        frequency: toFrequency(row),
        times: times.filter((t) => t.medication_id === row.id).map((t) => t.local_time),
        startDate: row.start_date,
        endDate: opt(row.end_date),
        doctorInstructions: opt(row.doctor_instructions),
        notes: opt(row.notes),
        remindersEnabled: row.reminders_enabled === 1,
      }),
    );
  };

  return {
    list,

    async save(input, id) {
      const stamp = now();
      const f = input.frequency;
      const values = [
        input.name.trim(),
        nullable(input.doseAmount),
        nullable(input.doseUnit),
        nullable(input.form),
        f.kind,
        f.kind === 'interval' ? f.days : null,
        f.kind === 'weekdays' ? JSON.stringify(normalizeWeekdays(f.days)) : null,
        input.startDate,
        nullable(input.endDate),
        nullable(input.doctorInstructions),
        nullable(input.notes),
        input.remindersEnabled ? 1 : 0,
      ];
      let savedId = id;
      await db.withTransactionAsync(async () => {
        if (id === undefined) {
          const result = await db.runAsync(
            `INSERT INTO medications (name, dose_amount, dose_unit, form, frequency_kind, interval_days, weekdays,
               start_date, end_date, doctor_instructions, notes, reminders_enabled, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [...values, stamp, stamp],
          );
          savedId = result.lastInsertRowId;
        } else {
          await db.runAsync(
            `UPDATE medications SET name = ?, dose_amount = ?, dose_unit = ?, form = ?, frequency_kind = ?,
               interval_days = ?, weekdays = ?, start_date = ?, end_date = ?, doctor_instructions = ?, notes = ?,
               reminders_enabled = ?, updated_at = ? WHERE id = ?`,
            [...values, stamp, id],
          );
          await db.runAsync('DELETE FROM medication_schedules WHERE medication_id = ?', [id]);
        }
        for (const time of normalizeTimes(input.times)) {
          await db.runAsync('INSERT INTO medication_schedules (medication_id, local_time) VALUES (?, ?)', [
            savedId!,
            time,
          ]);
        }
      });
      const saved = (await list()).find((m) => m.id === savedId);
      if (!saved) throw new Error('Medication was not saved.');
      return saved;
    },

    async remove(id) {
      await db.withTransactionAsync(async () => {
        await db.runAsync('DELETE FROM medication_logs WHERE medication_id = ?', [id]);
        await db.runAsync('DELETE FROM medication_schedules WHERE medication_id = ?', [id]);
        await db.runAsync('DELETE FROM medications WHERE id = ?', [id]);
      });
    },

    async logsInRange(from, to) {
      const rows = await db.getAllAsync<{
        medication_id: number;
        local_date: string;
        local_time: string;
        status: string;
        recorded_at: number;
      }>('SELECT * FROM medication_logs WHERE local_date BETWEEN ? AND ?', [from, to]);
      return rows.flatMap((r) => {
        const status = optEnum(RECORDED_DOSE_STATUSES, r.status);
        return status
          ? [{ medicationId: r.medication_id, date: r.local_date, time: r.local_time, status, recordedAt: r.recorded_at }]
          : [];
      });
    },

    async setStatus(medicationId, date, time, status) {
      if (status === null) {
        await db.runAsync('DELETE FROM medication_logs WHERE medication_id = ? AND local_date = ? AND local_time = ?', [
          medicationId,
          date,
          time,
        ]);
        return;
      }
      await db.runAsync(
        `INSERT INTO medication_logs (medication_id, local_date, local_time, status, recorded_at) VALUES (?, ?, ?, ?, ?)
         ON CONFLICT(medication_id, local_date, local_time) DO UPDATE SET status = excluded.status, recorded_at = excluded.recorded_at`,
        [medicationId, date, time, status, now()],
      );
    },
  };
}
