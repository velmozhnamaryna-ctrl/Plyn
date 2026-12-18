import { deleteDatabaseAsync, openDatabaseAsync } from 'expo-sqlite';
import { Platform } from 'react-native';

import type { MedicalStoreDeps } from './medicalStore';
import { secureStoreKeyProvider } from './secureStoreKeyProvider';

async function probeCipherSupport(): Promise<boolean> {
  try {
    const db = await openDatabaseAsync(':memory:', { useNewConnection: true });
    try {
      const row = await db.getFirstAsync<{ cipher_version?: string }>('PRAGMA cipher_version');
      return Boolean(row?.cipher_version);
    } finally {
      await db.closeAsync();
    }
  } catch {
    return false;
  }
}

/** Production dependencies of the medical store (expo-sqlite + SecureStore). */
export const expoMedicalDeps: MedicalStoreDeps = {
  openDatabase: (name, options) =>
    openDatabaseAsync(name, { useNewConnection: options?.newConnection ?? false }),
  deleteDatabase: (name) => deleteDatabaseAsync(name),
  // SecureStore has no web implementation; web always runs in demo mode.
  keyProvider: Platform.OS === 'web' ? null : secureStoreKeyProvider,
  probeCipherSupport,
};
