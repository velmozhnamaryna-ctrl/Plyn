import type { Migration } from './types';

/**
 * Key–value table for non-medical application settings
 * (for example, whether the welcome screen was completed).
 */
export const migration001: Migration = {
  version: 1,
  name: 'app_settings',
  up: `
    CREATE TABLE app_settings (
      key TEXT PRIMARY KEY NOT NULL,
      value TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
  `,
};
