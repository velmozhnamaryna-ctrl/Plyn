import type { SqlExecutor } from '../db/executor';
import { defaultSettings, type AppSettingKey, type AppSettings } from '@/types/settings';

export interface SettingsRepository {
  getAll(): Promise<AppSettings>;
  set<K extends AppSettingKey>(key: K, value: AppSettings[K]): Promise<void>;
}

const knownKeys = Object.keys(defaultSettings) as AppSettingKey[];

function isKnownKey(key: string): key is AppSettingKey {
  return (knownKeys as string[]).includes(key);
}

/** Stores settings as JSON values in the `app_settings` table. */
export function createSettingsRepository(
  db: SqlExecutor,
  now: () => Date = () => new Date(),
): SettingsRepository {
  return {
    async getAll() {
      const rows = await db.getAllAsync<{ key: string; value: string }>(
        'SELECT key, value FROM app_settings',
        [],
      );
      const settings: AppSettings = { ...defaultSettings };
      for (const row of rows) {
        if (!isKnownKey(row.key)) continue;
        try {
          const parsed: unknown = JSON.parse(row.value);
          if (typeof parsed === typeof defaultSettings[row.key]) {
            (settings as Record<AppSettingKey, unknown>)[row.key] = parsed;
          }
        } catch {
          // A corrupted value falls back to the default.
        }
      }
      return settings;
    },

    async set(key, value) {
      await db.runAsync(
        `INSERT INTO app_settings (key, value, updated_at) VALUES (?, ?, ?)
         ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
        [key, JSON.stringify(value), now().toISOString()],
      );
    },
  };
}
