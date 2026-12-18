/**
 * @jest-environment node
 */
import { createTestMedicalEnv, PLAINTEXT_HEADER, type TestMedicalEnv } from '../../../test/medicalTestDeps';
import { createProfileRepository } from '../repositories/profileRepository';
import {
  destroyMedicalStore,
  MEDICAL_DATABASE_NAME,
  MedicalStoreUnreadableError,
  openMedicalStore,
} from '../secure/medicalStore';
import { emptyProfile } from '@/types/profile';

let env: TestMedicalEnv;
afterEach(() => env?.cleanup());

const sampleProfile = () => {
  const profile = emptyProfile();
  profile.personal.name = 'Тест';
  profile.history.composition = { types: ['urate'], unknown: false, confirmation: 'lab' };
  return profile;
};

describe('protected medical store (SQLCipher-compatible engine)', () => {
  it('opens in protected mode and writes an encrypted file', async () => {
    env = createTestMedicalEnv();
    const store = await openMedicalStore(env.deps);
    expect(store.mode).toBe('protected');
    await createProfileRepository(store.db).save(sampleProfile());
    await store.db.closeAsync();

    const header = env.header(MEDICAL_DATABASE_NAME);
    expect(header).not.toBeNull();
    expect(header).not.toBe(PLAINTEXT_HEADER);
    // The plaintext must not appear anywhere in the file.
    const { readFileSync } = jest.requireActual<typeof import('node:fs')>('node:fs');
    const bytes = readFileSync(env.filePath(MEDICAL_DATABASE_NAME));
    expect(bytes.includes(Buffer.from('Тест'))).toBe(false);
    expect(bytes.includes(Buffer.from('CREATE TABLE'))).toBe(false);
  });

  it('cannot be read without the key', async () => {
    env = createTestMedicalEnv();
    const store = await openMedicalStore(env.deps);
    await createProfileRepository(store.db).save(sampleProfile());
    await store.db.closeAsync();

    const probe = await env.deps.openDatabase(MEDICAL_DATABASE_NAME, { newConnection: true });
    // The native driver's error comes from another realm, which `rejects.toThrow`
    // does not always recognise; compare the message explicitly.
    const outcome = await probe.getFirstAsync('SELECT count(*) FROM sqlite_master', []).then(
      () => 'read without the key',
      (error: unknown) => String(error),
    );
    expect(outcome).toMatch(/not a database/);
    await probe.closeAsync();
  });

  it('keeps data across restarts with the stored key', async () => {
    env = createTestMedicalEnv();
    const first = await openMedicalStore(env.deps);
    await createProfileRepository(first.db).save(sampleProfile());
    await first.db.closeAsync();

    const second = await openMedicalStore(env.deps);
    expect(second.mode).toBe('protected');
    const profile = await createProfileRepository(second.db).get();
    expect(profile.personal.name).toBe('Тест');
    expect(profile.history.composition).toMatchObject({ types: ['urate'], confirmation: 'lab' });
    await second.db.closeAsync();
  });

  it('reports an unreadable store when the key does not match', async () => {
    env = createTestMedicalEnv();
    const store = await openMedicalStore(env.deps);
    await createProfileRepository(store.db).save(sampleProfile());
    await store.db.closeAsync();

    env.keys.key = 'f'.repeat(64);
    await expect(openMedicalStore(env.deps)).rejects.toBeInstanceOf(MedicalStoreUnreadableError);
  });

  it('deletes the file and the key', async () => {
    env = createTestMedicalEnv();
    const store = await openMedicalStore(env.deps);
    await createProfileRepository(store.db).save(sampleProfile());
    const oldKey = env.keys.key;

    await destroyMedicalStore(env.deps, store);
    expect(env.header(MEDICAL_DATABASE_NAME)).toBeNull();
    expect(env.keys.key).toBeNull();

    const fresh = await openMedicalStore(env.deps);
    expect(fresh.mode).toBe('protected');
    expect(env.keys.key).not.toBe(oldKey);
    expect(await createProfileRepository(fresh.db).get()).toEqual(emptyProfile());
    await fresh.db.closeAsync();
  });

  it('can reset an unreadable store', async () => {
    env = createTestMedicalEnv();
    const store = await openMedicalStore(env.deps);
    await createProfileRepository(store.db).save(sampleProfile());
    await store.db.closeAsync();
    env.keys.key = 'e'.repeat(64);

    await destroyMedicalStore(env.deps, null);
    const fresh = await openMedicalStore(env.deps);
    expect(fresh.mode).toBe('protected');
    await fresh.db.closeAsync();
  });
});

describe('demo mode fallbacks', () => {
  it('uses demo mode without secure key storage and writes nothing to disk', async () => {
    env = createTestMedicalEnv({ keyProvider: 'none' });
    const store = await openMedicalStore(env.deps);
    expect(store).toMatchObject({ mode: 'demo', demoReason: 'secure-store-unavailable' });
    await createProfileRepository(store.db).save(sampleProfile());
    await store.db.closeAsync();
    expect(env.header(MEDICAL_DATABASE_NAME)).toBeNull();

    const again = await openMedicalStore(env.deps);
    expect(await createProfileRepository(again.db).get()).toEqual(emptyProfile());
  });

  it('uses demo mode when secure storage reports it is unavailable', async () => {
    env = createTestMedicalEnv();
    env.keys.available = false;
    expect(await openMedicalStore(env.deps)).toMatchObject({ mode: 'demo', demoReason: 'secure-store-unavailable' });
  });

  it('uses demo mode when SQLCipher is missing (Expo Go)', async () => {
    env = createTestMedicalEnv({ probe: false });
    const store = await openMedicalStore(env.deps);
    expect(store).toMatchObject({ mode: 'demo', demoReason: 'cipher-unavailable' });
    expect(env.header(MEDICAL_DATABASE_NAME)).toBeNull();
    expect(env.keys.key).toBeNull();
  });

  it('refuses a database that turns out to be unencrypted and deletes it', async () => {
    env = createTestMedicalEnv({ engine: 'plain', probe: true });
    const store = await openMedicalStore(env.deps);
    expect(store).toMatchObject({ mode: 'demo', demoReason: 'encryption-not-verified' });
    expect(env.header(MEDICAL_DATABASE_NAME)).toBeNull();
  });

  it('uses demo mode when the key cannot be created', async () => {
    env = createTestMedicalEnv();
    env.keys.failOnCreate = true;
    expect(await openMedicalStore(env.deps)).toMatchObject({ mode: 'demo', demoReason: 'open-failed' });
  });
});
