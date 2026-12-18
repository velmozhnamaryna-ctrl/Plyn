/// <reference types="node" />
/**
 * Renders the real app routes (src/app) with real SQLite storage in a
 * temporary directory and an SQLCipher-compatible engine for medical data.
 * Use with:
 *   jest.mock('@/data/db/appDatabase', () => require('./appHarness').appDatabaseMock);
 *   jest.mock('@/data/secure/expoMedicalDeps', () => require('./appHarness').medicalDepsMock);
 */
import { join } from 'node:path';

import { act, fireEvent, renderRouter, screen } from 'expo-router/testing-library';

import { migrate } from '@/data/db/migrate';
import { appMigrations } from '@/data/db/migrations';

import { createTestMedicalEnv, type TestMedicalEnv } from './medicalTestDeps';
import { createTestDatabase } from './nodeSqliteExecutor';

let env: TestMedicalEnv | null = null;

export function currentEnv(): TestMedicalEnv {
  if (!env) throw new Error('Call setupEnv() first.');
  return env;
}

export function setupEnv(options?: Parameters<typeof createTestMedicalEnv>[0]): TestMedicalEnv {
  env?.cleanup();
  env = createTestMedicalEnv(options);
  return env;
}

export async function cleanupEnv() {
  await stopApp();
  env?.cleanup();
  env = null;
}

export const appDatabaseMock = {
  openAppDatabase: async () => {
    const db = createTestDatabase(join(currentEnv().dir, 'plyn-app.db'));
    await migrate(db, appMigrations);
    return db;
  },
};

export const medicalDepsMock = {
  get expoMedicalDeps() {
    return currentEnv().deps;
  },
};

let unmountCurrent: (() => unknown) | null = null;

/** Unmounts the running app, if any (like closing it). */
export async function stopApp() {
  const unmount = unmountCurrent;
  unmountCurrent = null;
  if (unmount) {
    await act(async () => {
      await unmount();
    });
  }
}

/** Starts (or restarts) the app at `url`. Storage persists between restarts. */
export async function launchApp(url = '/') {
  await stopApp();
  const result = await renderRouter('./src/app', { initialUrl: url });
  unmountCurrent = result.unmount;
  return result;
}

export async function press(name: string | RegExp) {
  await fireEvent.press(await screen.findByRole('button', { name }));
}
