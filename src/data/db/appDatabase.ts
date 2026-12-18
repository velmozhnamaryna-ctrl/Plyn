import { openDatabaseAsync } from 'expo-sqlite';

import type { SqlExecutor } from './executor';
import { migrate } from './migrate';
import { appMigrations } from './migrations';

/**
 * File name of the regular, unencrypted app database. It holds only
 * non-medical settings. Medical data will live in a separate encrypted file.
 */
export const APP_DATABASE_NAME = 'plyn-app.db';

/** Opens the app database and brings its schema up to date. */
export async function openAppDatabase(): Promise<SqlExecutor> {
  const db = await openDatabaseAsync(APP_DATABASE_NAME);
  try {
    await db.execAsync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
    await migrate(db, appMigrations);
    return db;
  } catch (error) {
    await db.closeAsync().catch(() => undefined);
    throw error;
  }
}
