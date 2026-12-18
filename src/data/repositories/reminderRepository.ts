import type { SqlExecutor } from '@/data/db/executor';
import { isLocalTime } from '@/domain/localDate';
import { defaultReminderSettings, HYDRATION_INTERVALS, type ReminderSettings } from '@/types/care';

import { isRecord, parseJson } from './rowHelpers';

/** One row per reminder kind, plus `quiet-hours` and `general`. */
export interface ReminderRepository {
  get(): Promise<ReminderSettings>;
  save(settings: ReminderSettings): Promise<void>;
}

const time = (value: unknown, fallback: string) => (isLocalTime(value) ? value : fallback);

export function createReminderRepository(db: SqlExecutor): ReminderRepository {
  return {
    async get() {
      const settings = defaultReminderSettings();
      const rows = await db.getAllAsync<{ kind: string; enabled: number; config: string }>(
        'SELECT kind, enabled, config FROM reminders',
        [],
      );
      for (const row of rows) {
        const enabled = row.enabled === 1;
        const config = parseJson(row.config);
        const c = isRecord(config) ? config : {};
        switch (row.kind) {
          case 'hydration': {
            const d = settings.hydration;
            const interval = (HYDRATION_INTERVALS as readonly unknown[]).includes(c.intervalMin)
              ? (c.intervalMin as number)
              : d.intervalMin;
            settings.hydration = { enabled, start: time(c.start, d.start), end: time(c.end, d.end), intervalMin: interval };
            break;
          }
          case 'medications':
            settings.medications = { enabled };
            break;
          case 'appointments':
            settings.appointments = { enabled };
            break;
          case 'quiet-hours': {
            const d = settings.quietHours;
            settings.quietHours = { enabled, start: time(c.start, d.start), end: time(c.end, d.end) };
            break;
          }
          case 'general':
            settings.showDetails = c.showDetails === true;
            break;
        }
      }
      return settings;
    },

    async save(s) {
      const rows: [string, boolean, object][] = [
        ['hydration', s.hydration.enabled, { start: s.hydration.start, end: s.hydration.end, intervalMin: s.hydration.intervalMin }],
        ['medications', s.medications.enabled, {}],
        ['appointments', s.appointments.enabled, {}],
        ['quiet-hours', s.quietHours.enabled, { start: s.quietHours.start, end: s.quietHours.end }],
        ['general', true, { showDetails: s.showDetails }],
      ];
      await db.withTransactionAsync(async () => {
        for (const [kind, enabled, config] of rows) {
          await db.runAsync('INSERT OR REPLACE INTO reminders (kind, enabled, config) VALUES (?, ?, ?)', [
            kind,
            enabled ? 1 : 0,
            JSON.stringify(config),
          ]);
        }
      });
    },
  };
}
