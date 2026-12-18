import { getRandomBytesAsync } from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';

import { bytesToHex, isValidHexKey, type EncryptionKeyProvider } from './keyProvider';

/** SecureStore entry name. Changing it orphans existing databases. */
export const MEDICAL_KEY_NAME = 'plyn.medical-db-key.v1';

const options: SecureStore.SecureStoreOptions = {
  // Readable only while the device is unlocked; never synced to iCloud or
  // moved to another device through a backup.
  keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
};

/**
 * Key manager backed by expo-secure-store (iOS Keychain / Android Keystore)
 * and a cryptographically secure random generator from expo-crypto.
 */
export const secureStoreKeyProvider: EncryptionKeyProvider = {
  async isAvailable() {
    try {
      return await SecureStore.isAvailableAsync();
    } catch {
      return false;
    }
  },

  async getOrCreateKey() {
    const existing = await SecureStore.getItemAsync(MEDICAL_KEY_NAME, options);
    if (isValidHexKey(existing)) return existing;
    const key = bytesToHex(await getRandomBytesAsync(32));
    await SecureStore.setItemAsync(MEDICAL_KEY_NAME, key, options);
    return key;
  },

  async deleteKey() {
    await SecureStore.deleteItemAsync(MEDICAL_KEY_NAME, options);
  },
};
