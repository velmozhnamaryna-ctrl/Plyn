/**
 * @jest-environment node
 */
import { createTestDatabase } from '../../../test/nodeSqliteExecutor';
import { getSchemaVersion, migrate, MigrationError, validateMigrations } from '../db/migrate';
import { appMigrations, type Migration } from '../db/migrations';

describe('migrate', () => {
  it('creates the schema on an empty database', async () => {
    const db = createTestDatabase();
    const result = await migrate(db, appMigrations);

    expect(result).toEqual({ fromVersion: 0, toVersion: appMigrations.length, applied: [1] });
    expect(await getSchemaVersion(db)).toBe(appMigrations.length);
    const tables = db.raw
      .prepare("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name")
      .all() as { name: string }[];
    expect(tables.map((t) => t.name)).toContain('app_settings');
    await db.closeAsync();
  });

  it('is idempotent', async () => {
    const db = createTestDatabase();
    await migrate(db, appMigrations);
    const second = await migrate(db, appMigrations);
    expect(second.applied).toEqual([]);
    await db.closeAsync();
  });

  it('applies only pending migrations', async () => {
    const db = createTestDatabase();
    await migrate(db, appMigrations);
    const next: Migration = {
      version: appMigrations.length + 1,
      name: 'test_table',
      up: 'CREATE TABLE test_table (id INTEGER PRIMARY KEY);',
    };
    const result = await migrate(db, [...appMigrations, next]);
    expect(result.applied).toEqual([next.version]);
    await db.closeAsync();
  });

  it('rolls back a failing migration and keeps the previous version', async () => {
    const db = createTestDatabase();
    await migrate(db, appMigrations);
    const broken: Migration = {
      version: appMigrations.length + 1,
      name: 'broken',
      up: 'CREATE TABLE half_done (id INTEGER); THIS IS NOT SQL;',
    };

    await expect(migrate(db, [...appMigrations, broken])).rejects.toThrow();
    expect(await getSchemaVersion(db)).toBe(appMigrations.length);
    const leftovers = db.raw
      .prepare("SELECT name FROM sqlite_master WHERE name = 'half_done'")
      .all();
    expect(leftovers).toHaveLength(0);
    await db.closeAsync();
  });

  it('refuses a database created by a newer app version', async () => {
    const db = createTestDatabase();
    db.raw.exec(`PRAGMA user_version = ${appMigrations.length + 5}`);
    await expect(migrate(db, appMigrations)).rejects.toBeInstanceOf(MigrationError);
    await db.closeAsync();
  });

  it('rejects gaps and duplicates in migration versions', () => {
    const m = (version: number): Migration => ({ version, name: `m${version}`, up: '' });
    expect(() => validateMigrations([m(1), m(3)])).toThrow(MigrationError);
    expect(() => validateMigrations([m(1), m(1)])).toThrow(MigrationError);
    expect(() => validateMigrations([m(1), m(2)])).not.toThrow();
  });
});
