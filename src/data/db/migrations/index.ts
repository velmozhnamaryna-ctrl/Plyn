import { migration001 } from './001_app_settings';
import type { Migration } from './types';

/**
 * Migrations of the regular app database (`plyn-app.db`).
 * Append new migrations at the end; never edit or reorder shipped ones.
 * Medical data must NOT be added here: it belongs to the separate encrypted
 * database described in docs/security/encryption-plan.md.
 */
export const appMigrations: readonly Migration[] = [migration001];

export type { Migration } from './types';
