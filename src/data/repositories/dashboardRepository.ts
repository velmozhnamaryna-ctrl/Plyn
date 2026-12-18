import type { SqlExecutor } from '@/data/db/executor';
import { normalizeQuickVolumes } from '@/domain/water';
import { defaultDashboardPreferences, HOME_CARD_IDS, type DashboardPreferences, type HomeCardId } from '@/types/care';
import { isOneOf } from '@/types/profile';

import { isRecord, parseJson } from './rowHelpers';

export interface DashboardRepository {
  get(): Promise<DashboardPreferences>;
  save(preferences: DashboardPreferences): Promise<void>;
}

export function createDashboardRepository(db: SqlExecutor): DashboardRepository {
  return {
    async get() {
      const prefs = defaultDashboardPreferences();
      const rows = await db.getAllAsync<{ key: string; value: string }>('SELECT key, value FROM dashboard_preferences', []);
      for (const { key, value } of rows) {
        const parsed = parseJson(value);
        if (key === 'cardOrder' && Array.isArray(parsed)) {
          const order = parsed.filter((id): id is HomeCardId => isOneOf(HOME_CARD_IDS, id));
          if (order.length > 0) prefs.cardOrder = [...new Set(order)];
        } else if (key === 'cardVisibility' && isRecord(parsed)) {
          for (const [id, visible] of Object.entries(parsed)) {
            if (isOneOf(HOME_CARD_IDS, id) && typeof visible === 'boolean') prefs.cardVisibility[id] = visible;
          }
        } else if (key === 'quickVolumes' && Array.isArray(parsed)) {
          const volumes = normalizeQuickVolumes(parsed.filter((v): v is number => typeof v === 'number'));
          if (volumes) prefs.quickVolumes = volumes;
        } else if (key === 'defaultBeverage' && typeof parsed === 'string') {
          prefs.defaultBeverage = parsed;
        }
      }
      return prefs;
    },

    async save(prefs) {
      const entries: [string, unknown][] = [
        ['cardOrder', prefs.cardOrder ?? null],
        ['cardVisibility', prefs.cardVisibility],
        ['quickVolumes', prefs.quickVolumes],
        ['defaultBeverage', prefs.defaultBeverage],
      ];
      await db.withTransactionAsync(async () => {
        for (const [key, value] of entries) {
          if (value === null) await db.runAsync('DELETE FROM dashboard_preferences WHERE key = ?', [key]);
          else
            await db.runAsync('INSERT OR REPLACE INTO dashboard_preferences (key, value) VALUES (?, ?)', [
              key,
              JSON.stringify(value),
            ]);
        }
      });
    },
  };
}
