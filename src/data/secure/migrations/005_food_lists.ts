import type { Migration } from '@/data/db/migrations/types';

/**
 * «Харчування»: saved foods and recently viewed foods.
 *
 * Stored in the encrypted medical database (a list of foods can reveal the
 * condition) and removed with it. Foods are referenced by the catalogue id
 * (text): the catalogue ships with the app, so a food may disappear in a later
 * version — such rows are kept and shown as unavailable, never silently
 * deleted. Only the newest 20 views are kept.
 */
export const medicalMigration005: Migration = {
  version: 5,
  name: 'food_lists',
  up: `
    CREATE TABLE food_favorites (
      food_id TEXT PRIMARY KEY NOT NULL CHECK (length(food_id) BETWEEN 1 AND 64),
      added_at INTEGER NOT NULL
    );
    CREATE TABLE food_recent (
      food_id TEXT PRIMARY KEY NOT NULL CHECK (length(food_id) BETWEEN 1 AND 64),
      viewed_at INTEGER NOT NULL
    );
    CREATE INDEX food_recent_viewed ON food_recent (viewed_at DESC);
  `,
};
