/**
 * Where medical data lives in this session.
 *
 * - `protected`: SQLCipher-encrypted database, key in SecureStore, encryption
 *   verified on this device at startup.
 * - `demo`: protected storage is unavailable (Expo Go, web, a build without
 *   SQLCipher, or verification failed). Data lives in an in-memory database and
 *   disappears when the app closes.
 */
export type MedicalStorageMode = 'protected' | 'demo';

/** Why the app fell back to demo mode (for the privacy screen, never for logs). */
export type DemoReason =
  | 'cipher-unavailable'
  | 'secure-store-unavailable'
  | 'encryption-not-verified'
  | 'open-failed';
