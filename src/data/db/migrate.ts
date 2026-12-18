import type { SqlExecutor } from './executor';
import type { Migration } from './migrations/types';

export class MigrationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'MigrationError';
  }
}

export interface MigrationResult {
  fromVersion: number;
  toVersion: number;
  applied: number[];
}

/** Ensures versions are 1, 2, 3, … with no gaps or duplicates. */
export function validateMigrations(migrations: readonly Migration[]): void {
  migrations.forEach((migration, index) => {
    const expected = index + 1;
    if (migration.version !== expected) {
      throw new MigrationError(
        `Migration "${migration.name}" has version ${migration.version}, expected ${expected}.`,
      );
    }
  });
}

export async function getSchemaVersion(db: SqlExecutor): Promise<number> {
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version', []);
  return row?.user_version ?? 0;
}

/**
 * Applies pending migrations in order. Each migration and its version bump run
 * in one transaction, so a failed migration leaves the previous version intact.
 */
export async function migrate(
  db: SqlExecutor,
  migrations: readonly Migration[],
): Promise<MigrationResult> {
  validateMigrations(migrations);
  const latest = migrations.length;
  const fromVersion = await getSchemaVersion(db);

  if (fromVersion > latest) {
    throw new MigrationError(
      `Database version ${fromVersion} is newer than this app supports (${latest}).`,
    );
  }

  const applied: number[] = [];
  for (const migration of migrations.slice(fromVersion)) {
    await db.withTransactionAsync(async () => {
      await db.execAsync(migration.up);
      // `version` is a validated integer, so interpolation is safe here.
      await db.execAsync(`PRAGMA user_version = ${migration.version}`);
    });
    applied.push(migration.version);
  }

  return { fromVersion, toVersion: latest, applied };
}
