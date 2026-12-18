import type { SqlExecutor } from '@/data/db/executor';
import { WELLBEING_LEVELS, type LocalDate, type WellbeingInput, type WellbeingLog } from '@/types/care';

import { nullable, opt, optEnum } from './rowHelpers';

interface WellbeingRow {
  id: number;
  local_date: string;
  local_time: string;
  logged_at: number;
  level: string;
  note: string | null;
  source: string;
  symptom_entry_id: number | null;
}

export interface WellbeingRepository {
  inRange(from: LocalDate, to: LocalDate): Promise<WellbeingLog[]>;
  save(input: WellbeingInput & { loggedAt: number }, id?: number): Promise<WellbeingLog>;
  remove(id: number): Promise<void>;
}

export function createWellbeingRepository(db: SqlExecutor): WellbeingRepository {
  const inRange = async (from: LocalDate, to: LocalDate) => {
    const rows = await db.getAllAsync<WellbeingRow>(
      'SELECT * FROM wellbeing_logs WHERE local_date BETWEEN ? AND ? ORDER BY local_date, local_time, id',
      [from, to],
    );
    return rows.flatMap((r): WellbeingLog[] => {
      const level = optEnum(WELLBEING_LEVELS, r.level);
      if (!level) return [];
      return [
        {
          id: r.id,
          date: r.local_date,
          time: r.local_time,
          loggedAt: r.logged_at,
          level,
          note: opt(r.note),
          source: r.source === 'diary' ? 'diary' : 'quick',
          symptomEntryId: opt(r.symptom_entry_id),
        },
      ];
    });
  };

  return {
    inRange,
    async save(input, id) {
      let savedId = id;
      if (id === undefined) {
        const result = await db.runAsync(
          'INSERT INTO wellbeing_logs (local_date, local_time, logged_at, level, note, source) VALUES (?, ?, ?, ?, ?, ?)',
          [input.date, input.time, input.loggedAt, input.level, nullable(input.note), 'quick'],
        );
        savedId = result.lastInsertRowId;
      } else {
        await db.runAsync('UPDATE wellbeing_logs SET level = ?, note = ? WHERE id = ?', [
          input.level,
          nullable(input.note),
          id,
        ]);
      }
      const saved = (await inRange(input.date, input.date)).find((l) => l.id === savedId);
      if (!saved) throw new Error('Wellbeing log was not saved.');
      return saved;
    },
    async remove(id) {
      await db.runAsync('DELETE FROM wellbeing_logs WHERE id = ?', [id]);
    },
  };
}
