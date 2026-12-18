/// <reference types="node" />
/**
 * @jest-environment node
 */
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { createTestDatabase } from '../../../test/nodeSqliteExecutor';
import { migrate } from '../db/migrate';
import { appMigrations } from '../db/migrations';
import { createSettingsRepository } from '../repositories/settingsRepository';

async function setup() {
  const db = createTestDatabase();
  await migrate(db, appMigrations);
  const repository = createSettingsRepository(db, () => new Date('2026-01-01T00:00:00Z'));
  return { db, repository };
}

describe('settingsRepository', () => {
  it('returns defaults for an empty table', async () => {
    const { db, repository } = await setup();
    expect(await repository.getAll()).toEqual({ onboardingCompleted: false });
    await db.closeAsync();
  });

  it('stores and updates values', async () => {
    const { db, repository } = await setup();
    await repository.set('onboardingCompleted', true);
    expect(await repository.getAll()).toEqual({ onboardingCompleted: true });
    await repository.set('onboardingCompleted', false);
    expect(await repository.getAll()).toEqual({ onboardingCompleted: false });

    const rows = db.raw.prepare('SELECT * FROM app_settings').all();
    expect(rows).toEqual([
      { key: 'onboardingCompleted', value: 'false', updated_at: '2026-01-01T00:00:00.000Z' },
    ]);
    await db.closeAsync();
  });

  it('ignores unknown keys and corrupted or mistyped values', async () => {
    const { db, repository } = await setup();
    const insert = db.raw.prepare('INSERT INTO app_settings (key, value, updated_at) VALUES (?, ?, ?)');
    insert.run('somethingElse', 'true', 'x');
    insert.run('onboardingCompleted', '{not json', 'x');
    expect(await repository.getAll()).toEqual({ onboardingCompleted: false });

    db.raw.exec("UPDATE app_settings SET value = '\"yes\"' WHERE key = 'onboardingCompleted'");
    expect(await repository.getAll()).toEqual({ onboardingCompleted: false });
    await db.closeAsync();
  });

  it('persists across reopening the same database file', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'plyn-test-'));
    const file = join(dir, 'app.db');
    try {
      const first = createTestDatabase(file);
      await migrate(first, appMigrations);
      await createSettingsRepository(first).set('onboardingCompleted', true);
      await first.closeAsync();

      const second = createTestDatabase(file);
      const result = await migrate(second, appMigrations);
      expect(result.applied).toEqual([]);
      expect(await createSettingsRepository(second).getAll()).toEqual({ onboardingCompleted: true });
      await second.closeAsync();
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
