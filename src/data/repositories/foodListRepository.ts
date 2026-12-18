import type { SqlExecutor } from '@/data/db/executor';

/** How many recently viewed foods are kept. */
export const RECENT_LIMIT = 20;

const FOOD_ID = /^[A-Za-z0-9_.:-]{1,64}$/;

function checkId(foodId: string): void {
  if (!FOOD_ID.test(foodId)) throw new Error('Invalid food id.');
}

export interface FoodListRepository {
  /** Saved foods, newest first. */
  favorites(): Promise<string[]>;
  setFavorite(foodId: string, favorite: boolean): Promise<void>;
  /** Recently viewed foods, newest first. */
  recent(): Promise<string[]>;
  markViewed(foodId: string): Promise<void>;
  clearRecent(): Promise<void>;
}

export function createFoodListRepository(db: SqlExecutor, now: () => number = Date.now): FoodListRepository {
  return {
    async favorites() {
      const rows = await db.getAllAsync<{ food_id: string }>('SELECT food_id FROM food_favorites ORDER BY added_at DESC, rowid DESC', []);
      return rows.map((r) => r.food_id);
    },
    async setFavorite(foodId, favorite) {
      checkId(foodId);
      if (favorite) await db.runAsync('INSERT OR IGNORE INTO food_favorites (food_id, added_at) VALUES (?, ?)', [foodId, now()]);
      else await db.runAsync('DELETE FROM food_favorites WHERE food_id = ?', [foodId]);
    },
    async recent() {
      const rows = await db.getAllAsync<{ food_id: string }>('SELECT food_id FROM food_recent ORDER BY viewed_at DESC, rowid DESC', []);
      return rows.map((r) => r.food_id);
    },
    async markViewed(foodId) {
      checkId(foodId);
      await db.withTransactionAsync(async () => {
        // Re-inserted (new rowid) so the order is right even within one millisecond.
        await db.runAsync('DELETE FROM food_recent WHERE food_id = ?', [foodId]);
        await db.runAsync('INSERT INTO food_recent (food_id, viewed_at) VALUES (?, ?)', [foodId, now()]);
        await db.runAsync(
          'DELETE FROM food_recent WHERE food_id NOT IN (SELECT food_id FROM food_recent ORDER BY viewed_at DESC, rowid DESC LIMIT ?)',
          [RECENT_LIMIT],
        );
      });
    },
    async clearRecent() {
      await db.runAsync('DELETE FROM food_recent', []);
    },
  };
}
