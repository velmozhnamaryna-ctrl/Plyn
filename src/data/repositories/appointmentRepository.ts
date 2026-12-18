import type { SqlExecutor } from '@/data/db/executor';
import {
  APPOINTMENT_KINDS,
  APPOINTMENT_REMINDER_OFFSETS,
  type Appointment,
  type AppointmentInput,
  type AppointmentReminderOffset,
} from '@/types/care';

import { nullable, opt, optEnum } from './rowHelpers';

interface AppointmentRow {
  id: number;
  kind: string;
  title: string | null;
  local_date: string;
  local_time: string | null;
  location: string | null;
  notes: string | null;
  reminder_offset_min: number | null;
}

export interface AppointmentRepository {
  list(): Promise<Appointment[]>;
  save(input: AppointmentInput, id?: number): Promise<Appointment>;
  remove(id: number): Promise<void>;
}

const toOffset = (value: number | null): AppointmentReminderOffset =>
  (APPOINTMENT_REMINDER_OFFSETS as readonly (number | null)[]).includes(value)
    ? (value as AppointmentReminderOffset)
    : null;

export function createAppointmentRepository(db: SqlExecutor, now: () => number = Date.now): AppointmentRepository {
  const list = async () => {
    const rows = await db.getAllAsync<AppointmentRow>(
      'SELECT * FROM appointments ORDER BY local_date, local_time, id',
      [],
    );
    return rows.map(
      (r): Appointment => ({
        id: r.id,
        kind: optEnum(APPOINTMENT_KINDS, r.kind) ?? 'other',
        title: opt(r.title),
        date: r.local_date,
        time: opt(r.local_time),
        location: opt(r.location),
        notes: opt(r.notes),
        reminderOffsetMin: toOffset(r.reminder_offset_min),
      }),
    );
  };

  return {
    list,
    async save(input, id) {
      const values = [
        input.kind,
        nullable(input.title),
        input.date,
        nullable(input.time),
        nullable(input.location),
        nullable(input.notes),
        input.reminderOffsetMin,
      ];
      let savedId = id;
      if (id === undefined) {
        const result = await db.runAsync(
          `INSERT INTO appointments (kind, title, local_date, local_time, location, notes, reminder_offset_min, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [...values, now(), now()],
        );
        savedId = result.lastInsertRowId;
      } else {
        await db.runAsync(
          `UPDATE appointments SET kind = ?, title = ?, local_date = ?, local_time = ?, location = ?, notes = ?,
             reminder_offset_min = ?, updated_at = ? WHERE id = ?`,
          [...values, now(), id],
        );
      }
      const saved = (await list()).find((a) => a.id === savedId);
      if (!saved) throw new Error('Appointment was not saved.');
      return saved;
    },
    async remove(id) {
      await db.runAsync('DELETE FROM appointments WHERE id = ?', [id]);
    },
  };
}
