/** Contract of the database key manager. Implementation: secureStoreKeyProvider.ts. */
export interface EncryptionKeyProvider {
  /** False on platforms without secure key storage (for example, web). */
  isAvailable(): Promise<boolean>;
  /** Returns the stored key (64 hex characters) or creates and stores a new random one. */
  getOrCreateKey(): Promise<string>;
  /** Removes the key. The encrypted database becomes unreadable afterwards. */
  deleteKey(): Promise<void>;
}

const HEX_KEY = /^[0-9a-f]{64}$/;

export function isValidHexKey(value: unknown): value is string {
  return typeof value === 'string' && HEX_KEY.test(value);
}

export function bytesToHex(bytes: Uint8Array): string {
  let hex = '';
  for (const byte of bytes) hex += byte.toString(16).padStart(2, '0');
  return hex;
}
