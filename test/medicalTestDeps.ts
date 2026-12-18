/// <reference types="node" />
/**
 * MedicalStoreDeps for tests: real files in a temporary directory, an
 * in-memory fake of SecureStore, and a choice of SQLite engine:
 *  - `cipher`: SQLCipher-compatible encryption (better-sqlite3-multiple-ciphers
 *    in `cipher='sqlcipher'` mode) — emulates a build with useSQLCipher: true;
 *  - `plain`: ordinary SQLite where `PRAGMA key` is silently ignored —
 *    emulates a build without SQLCipher.
 */
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import Database from 'better-sqlite3-multiple-ciphers';

import type { EncryptionKeyProvider } from '@/data/secure/keyProvider';
import type { MedicalStoreDeps } from '@/data/secure/medicalStore';

import { createTestDatabase, wrapRawDatabase, type RawDatabase } from './nodeSqliteExecutor';

export interface FakeKeyProvider extends EncryptionKeyProvider {
  key: string | null;
  available: boolean;
  failOnCreate: boolean;
}

export function createFakeKeyProvider(): FakeKeyProvider {
  let counter = 0;
  const provider: FakeKeyProvider = {
    key: null,
    available: true,
    failOnCreate: false,
    async isAvailable() {
      return provider.available;
    },
    async getOrCreateKey() {
      if (provider.key) return provider.key;
      if (provider.failOnCreate) throw new Error('keychain unavailable');
      counter += 1;
      provider.key = (counter.toString(16).padStart(2, '0') + 'a7').repeat(16).slice(0, 64);
      return provider.key;
    },
    async deleteKey() {
      provider.key = null;
    },
  };
  return provider;
}

export interface TestMedicalEnv {
  deps: MedicalStoreDeps;
  keys: FakeKeyProvider;
  dir: string;
  filePath(name: string): string;
  /** First 16 bytes of a database file as text, or null if it does not exist. */
  header(name: string): string | null;
  cleanup(): void;
}

export function createTestMedicalEnv(
  options: { engine?: 'cipher' | 'plain'; probe?: boolean; keyProvider?: 'fake' | 'none' } = {},
): TestMedicalEnv {
  const { engine = 'cipher', probe = true, keyProvider = 'fake' } = options;
  const dir = mkdtempSync(join(tmpdir(), 'plyn-medical-'));
  const keys = createFakeKeyProvider();
  const filePath = (name: string) => join(dir, name);

  const deps: MedicalStoreDeps = {
    async openDatabase(name) {
      if (name === ':memory:') return createTestDatabase(':memory:');
      if (engine === 'plain') return createTestDatabase(filePath(name));
      const raw = new Database(filePath(name));
      // SQLCipher v4 compatible format, as used by expo-sqlite with useSQLCipher.
      raw.pragma("cipher='sqlcipher'");
      raw.pragma('legacy=4');
      return wrapRawDatabase(raw as unknown as RawDatabase);
    },
    async deleteDatabase(name) {
      for (const suffix of ['', '-wal', '-shm', '-journal']) rmSync(filePath(name) + suffix, { force: true });
    },
    keyProvider: keyProvider === 'fake' ? keys : null,
    async probeCipherSupport() {
      return probe;
    },
  };

  return {
    deps,
    keys,
    dir,
    filePath,
    header(name) {
      const path = filePath(name);
      return existsSync(path) ? readFileSync(path).subarray(0, 16).toString('latin1') : null;
    },
    cleanup() {
      rmSync(dir, { recursive: true, force: true });
    },
  };
}

export const PLAINTEXT_HEADER = 'SQLite format 3\0';
