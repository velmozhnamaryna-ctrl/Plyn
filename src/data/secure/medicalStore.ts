import type { SqlExecutor } from '@/data/db/executor';
import { migrate } from '@/data/db/migrate';
import type { DemoReason, MedicalStorageMode } from '@/types/medical';

import { isValidHexKey, type EncryptionKeyProvider } from './keyProvider';
import { medicalMigrations } from './migrations';

/** Encrypted database file. Never used without a verified key. */
export const MEDICAL_DATABASE_NAME = 'plyn-medical.db';
/** In-memory database used in demo mode: nothing reaches the disk. */
export const DEMO_DATABASE_NAME = ':memory:';

export interface MedicalStoreDeps {
  openDatabase(name: string, options?: { newConnection?: boolean }): Promise<SqlExecutor>;
  deleteDatabase(name: string): Promise<void>;
  /** `null` when the platform has no secure key storage at all. */
  keyProvider: EncryptionKeyProvider | null;
  /** Cheap check that the SQLite build supports SQLCipher. */
  probeCipherSupport(): Promise<boolean>;
}

export interface MedicalStore {
  mode: MedicalStorageMode;
  demoReason?: DemoReason;
  db: SqlExecutor;
}

/** The encrypted file exists but cannot be opened with the stored key. */
export class MedicalStoreUnreadableError extends Error {
  constructor() {
    super('The protected medical database cannot be opened with the stored key.');
    this.name = 'MedicalStoreUnreadableError';
  }
}

async function openDemoStore(deps: MedicalStoreDeps, demoReason: DemoReason): Promise<MedicalStore> {
  const db = await deps.openDatabase(DEMO_DATABASE_NAME, { newConnection: true });
  await migrate(db, medicalMigrations);
  return { mode: 'demo', demoReason, db };
}

async function applyKey(db: SqlExecutor, key: string): Promise<void> {
  if (!isValidHexKey(key)) throw new Error('Invalid key format.');
  // PRAGMA does not accept bound parameters; the key is validated hex only.
  await db.execAsync(`PRAGMA key = "x'${key}'";`);
}

/** True when the file can be read WITHOUT the key, i.e. it is not encrypted. */
async function isReadableWithoutKey(deps: MedicalStoreDeps): Promise<boolean> {
  let probe: SqlExecutor | null = null;
  try {
    probe = await deps.openDatabase(MEDICAL_DATABASE_NAME, { newConnection: true });
    await probe.getFirstAsync('SELECT count(*) AS n FROM sqlite_master', []);
    return true;
  } catch {
    return false;
  } finally {
    await probe?.closeAsync().catch(() => undefined);
  }
}

async function hasStoredProfile(db: SqlExecutor): Promise<boolean> {
  const row = await db.getFirstAsync<{ n: number }>('SELECT count(*) AS n FROM profile', []);
  return (row?.n ?? 0) > 0;
}

/**
 * Opens medical storage. Real data is stored only when ALL of these hold:
 * secure key storage is available, the SQLite build has SQLCipher, the key
 * opens the database, and the file is verified to be unreadable without the
 * key. Otherwise the app runs in demo mode with an in-memory database.
 *
 * Verification happens after migrations (schema only) and before any medical
 * data can be written.
 */
export async function openMedicalStore(deps: MedicalStoreDeps): Promise<MedicalStore> {
  const keyProvider = deps.keyProvider;
  if (!keyProvider || !(await keyProvider.isAvailable())) {
    return openDemoStore(deps, 'secure-store-unavailable');
  }
  if (!(await deps.probeCipherSupport())) {
    return openDemoStore(deps, 'cipher-unavailable');
  }

  let db: SqlExecutor;
  try {
    const key = await keyProvider.getOrCreateKey();
    db = await deps.openDatabase(MEDICAL_DATABASE_NAME, { newConnection: true });
    await applyKey(db, key);
  } catch {
    return openDemoStore(deps, 'open-failed');
  }

  try {
    // Fails with "file is not a database" when the key does not match.
    await db.getFirstAsync('SELECT count(*) AS n FROM sqlite_master', []);
  } catch {
    await db.closeAsync().catch(() => undefined);
    throw new MedicalStoreUnreadableError();
  }

  try {
    await migrate(db, medicalMigrations);
  } catch (error) {
    await db.closeAsync().catch(() => undefined);
    throw error;
  }

  if (await isReadableWithoutKey(deps)) {
    // Not encrypted. Remove the file if it holds no profile (only the schema
    // we just created), and never write medical data to it.
    const empty = !(await hasStoredProfile(db).catch(() => true));
    await db.closeAsync().catch(() => undefined);
    if (empty) await deps.deleteDatabase(MEDICAL_DATABASE_NAME).catch(() => undefined);
    return openDemoStore(deps, 'encryption-not-verified');
  }

  return { mode: 'protected', db };
}

/**
 * Irreversibly deletes medical data: the database file (protected mode) and
 * its key. In demo mode the in-memory database is simply dropped.
 */
export async function destroyMedicalStore(deps: MedicalStoreDeps, store: MedicalStore | null): Promise<void> {
  await store?.db.closeAsync().catch(() => undefined);
  if (!store || store.mode === 'protected') {
    await deps.deleteDatabase(MEDICAL_DATABASE_NAME).catch(() => undefined);
    await deps.keyProvider?.deleteKey().catch(() => undefined);
  }
}
