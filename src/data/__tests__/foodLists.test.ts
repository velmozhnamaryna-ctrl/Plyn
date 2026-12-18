/**
 * @jest-environment node
 *
 * Saved and recently viewed foods (migration 005), with synthetic ids.
 */
import { createTestDatabase } from '../../../test/nodeSqliteExecutor';
import { migrate } from '../db/migrate';
import { createFoodListRepository, RECENT_LIMIT } from '../repositories/foodListRepository';
import { medicalMigrations } from '../secure/migrations';

async function setup(version = medicalMigrations.length) {
  const db = createTestDatabase();
  await db.execAsync('PRAGMA foreign_keys = OFF');
  await migrate(db, medicalMigrations.slice(0, version));
  return db;
}

describe('migration 005', () => {
  it('adds the food lists to a stage 4 database without touching its data', async () => {
    const db = await setup(4);
    await db.runAsync("INSERT INTO stones (status, created_at, updated_at) VALUES ('detected', 1, 1)", []);
    await migrate(db, medicalMigrations);
    const version = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version', []);
    expect(version?.user_version).toBe(medicalMigrations.length);
    expect((await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM stones', []))?.n).toBe(1);
    expect(await createFoodListRepository(db).favorites()).toEqual([]);
    await db.closeAsync();
  });
});

describe('food lists', () => {
  it('saves and removes foods, newest first, without duplicates', async () => {
    const db = await setup();
    let t = 0;
    const repo = createFoodListRepository(db, () => ++t);
    await repo.setFavorite('food_003', true);
    await repo.setFavorite('food_014', true);
    await repo.setFavorite('food_003', true);
    expect(await repo.favorites()).toEqual(['food_014', 'food_003']);
    await repo.setFavorite('food_014', false);
    expect(await repo.favorites()).toEqual(['food_003']);
    await db.closeAsync();
  });

  it('keeps the newest views only, moving a re-viewed food to the top', async () => {
    const db = await setup();
    const repo = createFoodListRepository(db, () => 1000); // same millisecond on purpose
    for (let i = 1; i <= RECENT_LIMIT + 5; i++) await repo.markViewed(`food_${i}`);
    await repo.markViewed('food_10');
    const recent = await repo.recent();
    expect(recent).toHaveLength(RECENT_LIMIT);
    expect(recent[0]).toBe('food_10');
    expect(recent[1]).toBe(`food_${RECENT_LIMIT + 5}`);
    expect(recent).not.toContain('food_1');
    await repo.clearRecent();
    expect(await repo.recent()).toEqual([]);
    await db.closeAsync();
  });

  it('rejects ids that are not catalogue ids', async () => {
    const db = await setup();
    const repo = createFoodListRepository(db);
    await expect(repo.setFavorite("x'); DROP TABLE food_favorites; --", true)).rejects.toThrow('Invalid food id.');
    await expect(repo.markViewed('')).rejects.toThrow('Invalid food id.');
    await expect(repo.markViewed('x'.repeat(65))).rejects.toThrow('Invalid food id.');
    expect(await repo.favorites()).toEqual([]);
    await db.closeAsync();
  });
});
