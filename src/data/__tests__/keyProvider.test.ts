import * as Crypto from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';

import { bytesToHex, isValidHexKey } from '../secure/keyProvider';
import { MEDICAL_KEY_NAME, secureStoreKeyProvider } from '../secure/secureStoreKeyProvider';

jest.mock('expo-secure-store', () => {
  const store = new Map<string, string>();
  return {
    WHEN_UNLOCKED_THIS_DEVICE_ONLY: 'WHEN_UNLOCKED_THIS_DEVICE_ONLY',
    isAvailableAsync: jest.fn(async () => true),
    getItemAsync: jest.fn(async (key: string) => store.get(key) ?? null),
    setItemAsync: jest.fn(async (key: string, value: string) => void store.set(key, value)),
    deleteItemAsync: jest.fn(async (key: string) => void store.delete(key)),
    __store: store,
  };
});

jest.mock('expo-crypto', () => ({
  getRandomBytesAsync: jest.fn(async (n: number) => Uint8Array.from({ length: n }, (_, i) => (i * 37 + 11) % 256)),
}));

const store = (SecureStore as unknown as { __store: Map<string, string> }).__store;

beforeEach(() => {
  store.clear();
  jest.clearAllMocks();
});

describe('key helpers', () => {
  it('converts bytes to lowercase hex', () => {
    expect(bytesToHex(Uint8Array.from([0, 15, 16, 255]))).toBe('000f10ff');
  });

  it('accepts only 64 lowercase hex characters', () => {
    expect(isValidHexKey('a'.repeat(64))).toBe(true);
    expect(isValidHexKey('A'.repeat(64))).toBe(false);
    expect(isValidHexKey('a'.repeat(63))).toBe(false);
    expect(isValidHexKey(`${'a'.repeat(62)}"'`)).toBe(false);
    expect(isValidHexKey(null)).toBe(false);
  });
});

describe('secureStoreKeyProvider', () => {
  it('creates a 256-bit random key stored only on this device', async () => {
    const key = await secureStoreKeyProvider.getOrCreateKey();
    expect(key).toMatch(/^[0-9a-f]{64}$/);
    expect(Crypto.getRandomBytesAsync).toHaveBeenCalledWith(32);
    expect(SecureStore.setItemAsync).toHaveBeenCalledWith(MEDICAL_KEY_NAME, key, {
      keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
    });
  });

  it('returns the existing key instead of creating a new one', async () => {
    const first = await secureStoreKeyProvider.getOrCreateKey();
    const second = await secureStoreKeyProvider.getOrCreateKey();
    expect(second).toBe(first);
    expect(Crypto.getRandomBytesAsync).toHaveBeenCalledTimes(1);
  });

  it('replaces a corrupted stored value', async () => {
    store.set(MEDICAL_KEY_NAME, 'not-a-key');
    expect(await secureStoreKeyProvider.getOrCreateKey()).toMatch(/^[0-9a-f]{64}$/);
  });

  it('deletes the key', async () => {
    await secureStoreKeyProvider.getOrCreateKey();
    await secureStoreKeyProvider.deleteKey();
    expect(store.has(MEDICAL_KEY_NAME)).toBe(false);
  });

  it('reports availability and survives errors', async () => {
    expect(await secureStoreKeyProvider.isAvailable()).toBe(true);
    (SecureStore.isAvailableAsync as jest.Mock).mockRejectedValueOnce(new Error('boom'));
    expect(await secureStoreKeyProvider.isAvailable()).toBe(false);
  });
});
