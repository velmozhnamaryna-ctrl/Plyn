import type { SqlExecutor } from '@/data/db/executor';
import { parseLabValue } from '@/domain/labs';
import {
  LAB_CATEGORIES,
  SPECIMEN_TYPES,
  type LabIndicator,
  type LabIndicatorInput,
  type LabResult,
  type LabResultInput,
} from '@/types/health';

import { ensureUpdated, nullable, opt, optEnum } from './rowHelpers';

interface IndicatorRow {
  id: number;
  name: string;
  category: string;
  specimen: string | null;
  catalog_key: string | null;
}

interface ResultRow {
  id: number;
  indicator_id: number;
  local_date: string;
  value_raw: string;
  value_number: number | null;
  unit: string | null;
  reference_range: string | null;
  laboratory: string | null;
  doctor_comment: string | null;
  notes: string | null;
  method: string | null;
}

export interface LabRepository {
  indicators(): Promise<LabIndicator[]>;
  saveIndicator(input: LabIndicatorInput, id?: number): Promise<number>;
  /** Deletes the indicator with all its results. */
  removeIndicator(id: number): Promise<void>;
  results(): Promise<LabResult[]>;
  saveResult(input: LabResultInput, id?: number): Promise<number>;
  removeResult(id: number): Promise<void>;
}

export function createLabRepository(db: SqlExecutor, now: () => number = Date.now): LabRepository {
  return {
    async indicators() {
      const rows = await db.getAllAsync<IndicatorRow>('SELECT * FROM lab_indicators ORDER BY id', []);
      return rows.map(
        (r): LabIndicator => ({
          id: r.id,
          name: r.name,
          category: optEnum(LAB_CATEGORIES, r.category) ?? 'other',
          specimen: optEnum(SPECIMEN_TYPES, r.specimen),
          catalogKey: opt(r.catalog_key),
        }),
      );
    },

    async saveIndicator(input, id) {
      const values = [input.name.trim(), input.category, nullable(input.specimen), nullable(input.catalogKey)];
      if (id === undefined) {
        const result = await db.runAsync(
          'INSERT INTO lab_indicators (name, category, specimen, catalog_key, created_at) VALUES (?, ?, ?, ?, ?)',
          [...values, now()],
        );
        return result.lastInsertRowId;
      }
      const current = await db.getFirstAsync<{ category: string; specimen: string | null; results: number }>(
        'SELECT category, specimen, (SELECT COUNT(*) FROM lab_results WHERE indicator_id = ?) AS results FROM lab_indicators WHERE id = ?',
        [id, id],
      );
      if (current && current.results > 0 && (current.category !== input.category || current.specimen !== (input.specimen ?? null))) {
        // Changing the specimen would silently relabel results already entered.
        throw new Error('Indicator with results: category and specimen are fixed.');
      }
      ensureUpdated(await db.runAsync('UPDATE lab_indicators SET name = ?, category = ?, specimen = ?, catalog_key = ? WHERE id = ?', [
        ...values,
        id,
      ]));
      return id;
    },

    async removeIndicator(id) {
      await db.withTransactionAsync(async () => {
        await db.runAsync(
          "DELETE FROM attachments WHERE owner = 'lab-result' AND owner_id IN (SELECT id FROM lab_results WHERE indicator_id = ?)",
          [id],
        );
        await db.runAsync('DELETE FROM lab_results WHERE indicator_id = ?', [id]);
        await db.runAsync('DELETE FROM lab_indicators WHERE id = ?', [id]);
      });
    },

    async results() {
      const rows = await db.getAllAsync<ResultRow>('SELECT * FROM lab_results ORDER BY local_date, id', []);
      return rows.map(
        (r): LabResult => ({
          id: r.id,
          indicatorId: r.indicator_id,
          date: r.local_date,
          // The number is always re-derived from the raw text, so «<5» can never become 5.
          value: parseLabValue(r.value_raw) ?? { raw: r.value_raw },
          unit: opt(r.unit),
          referenceRange: opt(r.reference_range),
          method: opt(r.method),
          laboratory: opt(r.laboratory),
          doctorComment: opt(r.doctor_comment),
          notes: opt(r.notes),
        }),
      );
    },

    async saveResult(input, id) {
      const values = [
        input.indicatorId,
        input.date,
        input.value.raw,
        nullable(parseLabValue(input.value.raw)?.number),
        nullable(input.unit),
        nullable(input.referenceRange),
        nullable(input.laboratory),
        nullable(input.doctorComment),
        nullable(input.notes),
        nullable(input.method),
      ];
      if (id === undefined) {
        const result = await db.runAsync(
          `INSERT INTO lab_results (indicator_id, local_date, value_raw, value_number, unit, reference_range, laboratory,
             doctor_comment, notes, method, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [...values, now(), now()],
        );
        return result.lastInsertRowId;
      }
      ensureUpdated(await db.runAsync(
        `UPDATE lab_results SET indicator_id = ?, local_date = ?, value_raw = ?, value_number = ?, unit = ?,
           reference_range = ?, laboratory = ?, doctor_comment = ?, notes = ?, method = ?, updated_at = ? WHERE id = ?`,
        [...values, now(), id],
      ));
      return id;
    },

    async removeResult(id) {
      await db.withTransactionAsync(async () => {
        await db.runAsync("DELETE FROM attachments WHERE owner = 'lab-result' AND owner_id = ?", [id]);
        await db.runAsync('DELETE FROM lab_results WHERE id = ?', [id]);
      });
    },
  };
}
