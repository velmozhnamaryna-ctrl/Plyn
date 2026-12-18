import type { SqlExecutor } from '@/data/db/executor';
import type { BeverageType, LocalDate, WaterLog, WaterLogInput } from '@/types/care';

import { opt } from './rowHelpers';

interface WaterRow {
  id: number;
  volume_ml: number;
  beverage_id: string | null;
  local_date: string;
  local_time: string;
  logged_at: number;
  utc_offset_min: number;
}

const toLog = (row: WaterRow): WaterLog => ({
  id: row.id,
  volumeMl: row.volume_ml,
  beverageId: row.beverage_id,
  date: row.local_date,
  time: row.local_time,
  loggedAt: row.logged_at,
  utcOffsetMin: row.utc_offset_min,
});

/** Instant and offset are computed by the caller in the device's zone. */
export interface WaterWrite extends WaterLogInput {
  loggedAt: number;
  utcOffsetMin: number;
}

export interface WaterRepository {
  beverages(): Promise<BeverageType[]>;
  inRange(from: LocalDate, to: LocalDate): Promise<WaterLog[]>;
  get(id: number): Promise<WaterLog | null>;
  add(entry: WaterWrite): Promise<WaterLog>;
  update(id: number, entry: WaterWrite): Promise<WaterLog>;
  remove(id: number): Promise<void>;
  /** Puts back a deleted entry with its original id (undo). */
  restore(log: WaterLog): Promise<void>;
  firstDate(): Promise<LocalDate | undefined>;
}

const SELECT = 'SELECT id, volume_ml, beverage_id, local_date, local_time, logged_at, utc_offset_min FROM water_logs';

export function createWaterRepository(db: SqlExecutor, now: () => number = Date.now): WaterRepository {
  const get = async (id: number) => {
    const row = await db.getFirstAsync<WaterRow>(`${SELECT} WHERE id = ?`, [id]);
    return row ? toLog(row) : null;
  };

  return {
    async beverages() {
      const rows = await db.getAllAsync<{ id: string; name: string | null; built_in: number; sort_order: number }>(
        'SELECT id, name, built_in, sort_order FROM beverage_types ORDER BY sort_order, id',
        [],
      );
      return rows.map((r) => ({ id: r.id, name: opt(r.name), builtIn: r.built_in === 1, sortOrder: r.sort_order }));
    },

    async inRange(from, to) {
      const rows = await db.getAllAsync<WaterRow>(
        `${SELECT} WHERE local_date BETWEEN ? AND ? ORDER BY local_date, local_time, id`,
        [from, to],
      );
      return rows.map(toLog);
    },

    get,

    async add(entry) {
      const stamp = now();
      const result = await db.runAsync(
        `INSERT INTO water_logs (volume_ml, beverage_id, local_date, local_time, logged_at, utc_offset_min, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [entry.volumeMl, entry.beverageId, entry.date, entry.time, entry.loggedAt, entry.utcOffsetMin, stamp, stamp],
      );
      const created = await get(result.lastInsertRowId);
      if (!created) throw new Error('Water log was not saved.');
      return created;
    },

    async update(id, entry) {
      await db.runAsync(
        `UPDATE water_logs SET volume_ml = ?, beverage_id = ?, local_date = ?, local_time = ?, logged_at = ?,
           utc_offset_min = ?, updated_at = ? WHERE id = ?`,
        [entry.volumeMl, entry.beverageId, entry.date, entry.time, entry.loggedAt, entry.utcOffsetMin, now(), id],
      );
      const updated = await get(id);
      if (!updated) throw new Error('Water log not found.');
      return updated;
    },

    async remove(id) {
      await db.runAsync('DELETE FROM water_logs WHERE id = ?', [id]);
    },

    async restore(log) {
      const stamp = now();
      await db.runAsync(
        `INSERT OR REPLACE INTO water_logs (id, volume_ml, beverage_id, local_date, local_time, logged_at, utc_offset_min, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [log.id, log.volumeMl, log.beverageId, log.date, log.time, log.loggedAt, log.utcOffsetMin, stamp, stamp],
      );
    },

    async firstDate() {
      const row = await db.getFirstAsync<{ first: string | null }>('SELECT MIN(local_date) AS first FROM water_logs', []);
      return opt(row?.first ?? null);
    },
  };
}
