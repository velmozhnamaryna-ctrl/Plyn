import type { SqlExecutor } from '@/data/db/executor';
import { WELLBEING_LEVELS, type WellbeingLevel } from '@/types/care';
import {
  ACCOMPANYING_SYMPTOMS,
  PAIN_LOCATIONS,
  SYMPTOM_DURATIONS,
  type SymptomEntry,
  type SymptomEntryInput,
} from '@/types/health';
import { isOneOf } from '@/types/profile';

import { ensureUpdated, nullable, opt, optEnum, parseJson } from './rowHelpers';

interface SymptomRow {
  id: number;
  local_date: string;
  local_time: string;
  logged_at: number;
  utc_offset_min: number;
  pain: number | null;
  locations: string;
  location_note: string | null;
  duration: string | null;
  symptoms: string;
  symptoms_note: string | null;
  notes: string | null;
}

function list<T extends string>(values: readonly T[], text: string): T[] {
  const parsed = parseJson(text);
  return Array.isArray(parsed) ? [...new Set(parsed.filter((v): v is T => isOneOf(values, v)))] : [];
}

export interface SymptomSaveInput extends SymptomEntryInput {
  loggedAt: number;
  utcOffsetMin: number;
  /**
   * The wellbeing mark of this entry. Stored as the one row in
   * `wellbeing_logs` (source 'diary') that «Сьогодні» also shows;
   * `null` removes it.
   */
  wellbeing: { level: WellbeingLevel } | null;
}

export interface SymptomRepository {
  list(): Promise<SymptomEntry[]>;
  save(input: SymptomSaveInput, id?: number): Promise<number>;
  /** Deletes the entry and its own wellbeing mark. */
  remove(id: number): Promise<void>;
}

export function createSymptomRepository(db: SqlExecutor, now: () => number = Date.now): SymptomRepository {
  return {
    async list() {
      const rows = await db.getAllAsync<SymptomRow>('SELECT * FROM symptom_logs ORDER BY local_date, local_time, id', []);
      return rows.map(
        (r): SymptomEntry => ({
          id: r.id,
          date: r.local_date,
          time: r.local_time,
          loggedAt: r.logged_at,
          utcOffsetMin: r.utc_offset_min,
          pain: r.pain === null ? undefined : r.pain,
          locations: list(PAIN_LOCATIONS, r.locations),
          locationNote: opt(r.location_note),
          duration: optEnum(SYMPTOM_DURATIONS, r.duration),
          symptoms: list(ACCOMPANYING_SYMPTOMS, r.symptoms),
          symptomsNote: opt(r.symptoms_note),
          notes: opt(r.notes),
        }),
      );
    },

    async save(input, id) {
      if (input.wellbeing && !isOneOf(WELLBEING_LEVELS, input.wellbeing.level)) throw new Error('Unknown wellbeing level.');
      const values = [
        input.date,
        input.time,
        input.loggedAt,
        input.utcOffsetMin,
        input.pain === undefined ? null : input.pain,
        JSON.stringify([...new Set(input.locations)]),
        nullable(input.locationNote),
        nullable(input.duration),
        JSON.stringify([...new Set(input.symptoms)]),
        nullable(input.symptomsNote),
        nullable(input.notes),
      ];
      let savedId = id ?? 0;
      await db.withTransactionAsync(async () => {
        if (id === undefined) {
          const result = await db.runAsync(
            `INSERT INTO symptom_logs (local_date, local_time, logged_at, utc_offset_min, pain, locations, location_note,
               duration, symptoms, symptoms_note, notes, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [...values, now(), now()],
          );
          savedId = result.lastInsertRowId;
        } else {
          ensureUpdated(await db.runAsync(
            `UPDATE symptom_logs SET local_date = ?, local_time = ?, logged_at = ?, utc_offset_min = ?, pain = ?, locations = ?,
               location_note = ?, duration = ?, symptoms = ?, symptoms_note = ?, notes = ?, updated_at = ? WHERE id = ?`,
            [...values, now(), id],
          ));
        }
        const existing = await db.getFirstAsync<{ id: number }>('SELECT id FROM wellbeing_logs WHERE symptom_entry_id = ?', [
          savedId,
        ]);
        if (!input.wellbeing) {
          if (existing) await db.runAsync('DELETE FROM wellbeing_logs WHERE id = ?', [existing.id]);
        } else if (existing) {
          await db.runAsync('UPDATE wellbeing_logs SET local_date = ?, local_time = ?, logged_at = ?, level = ? WHERE id = ?', [
            input.date,
            input.time,
            input.loggedAt,
            input.wellbeing.level,
            existing.id,
          ]);
        } else {
          await db.runAsync(
            `INSERT INTO wellbeing_logs (local_date, local_time, logged_at, level, source, symptom_entry_id)
             VALUES (?, ?, ?, ?, 'diary', ?)`,
            [input.date, input.time, input.loggedAt, input.wellbeing.level, savedId],
          );
        }
      });
      return savedId;
    },

    async remove(id) {
      await db.withTransactionAsync(async () => {
        await db.runAsync('DELETE FROM wellbeing_logs WHERE symptom_entry_id = ?', [id]);
        await db.runAsync('DELETE FROM symptom_logs WHERE id = ?', [id]);
      });
    },
  };
}
