import type { Migration } from '@/data/db/migrations/types';

/** Medical profile schema. Lives ONLY in the encrypted database (or in memory in demo mode). */
export const medicalMigration001: Migration = {
  version: 1,
  name: 'medical_profile',
  up: `
    CREATE TABLE profile (
      id INTEGER PRIMARY KEY NOT NULL CHECK (id = 1),
      visit_reason TEXT,
      name TEXT,
      age_kind TEXT,
      age_value INTEGER,
      height_cm REAL,
      weight_kg REAL,
      first_episode_year INTEGER,
      recurrence TEXT,
      current_status TEXT,
      composition_unknown INTEGER NOT NULL DEFAULT 0,
      composition_confirmation TEXT,
      composition_source TEXT,
      composition_determined_on TEXT,
      comorbidities TEXT,
      restrictions TEXT,
      doctor_recommendations TEXT,
      fluid_target_ml INTEGER,
      reminders_hydration INTEGER NOT NULL DEFAULT 0,
      reminders_medications INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE profile_stone_types (stone_type TEXT PRIMARY KEY NOT NULL);
    CREATE TABLE profile_goals (goal TEXT PRIMARY KEY NOT NULL);
    CREATE TABLE hidden_home_cards (card_id TEXT PRIMARY KEY NOT NULL);
    CREATE TABLE onboarding_progress (
      id INTEGER PRIMARY KEY NOT NULL CHECK (id = 1),
      step TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
  `,
};
