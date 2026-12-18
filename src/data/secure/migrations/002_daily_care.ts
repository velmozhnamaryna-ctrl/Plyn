import type { Migration } from '@/data/db/migrations/types';

/**
 * Daily care: fluid, medications, wellbeing, appointments, reminders and the
 * home screen layout. Also moves the stage-2 home card and reminder choices
 * out of the profile.
 */
export const medicalMigration002: Migration = {
  version: 2,
  name: 'daily_care',
  up: `
    CREATE TABLE beverage_types (
      id TEXT PRIMARY KEY NOT NULL,
      name TEXT,
      built_in INTEGER NOT NULL DEFAULT 0,
      sort_order INTEGER NOT NULL DEFAULT 0
    );
    INSERT INTO beverage_types (id, built_in, sort_order) VALUES
      ('water', 1, 0), ('tea', 1, 1), ('coffee', 1, 2), ('juice', 1, 3),
      ('milk', 1, 4), ('mineral-water', 1, 5), ('other', 1, 6);

    CREATE TABLE water_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      volume_ml INTEGER NOT NULL CHECK (volume_ml >= 0),
      beverage_id TEXT REFERENCES beverage_types (id),
      local_date TEXT NOT NULL,
      local_time TEXT NOT NULL,
      logged_at INTEGER NOT NULL,
      utc_offset_min INTEGER NOT NULL,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );
    CREATE INDEX water_logs_by_date ON water_logs (local_date, local_time);

    CREATE TABLE medications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      dose_amount TEXT,
      dose_unit TEXT,
      form TEXT,
      frequency_kind TEXT NOT NULL,
      interval_days INTEGER,
      weekdays TEXT,
      start_date TEXT NOT NULL,
      end_date TEXT,
      doctor_instructions TEXT,
      notes TEXT,
      reminders_enabled INTEGER NOT NULL DEFAULT 1,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );

    CREATE TABLE medication_schedules (
      medication_id INTEGER NOT NULL REFERENCES medications (id) ON DELETE CASCADE,
      local_time TEXT NOT NULL,
      PRIMARY KEY (medication_id, local_time)
    );

    CREATE TABLE medication_logs (
      medication_id INTEGER NOT NULL REFERENCES medications (id) ON DELETE CASCADE,
      local_date TEXT NOT NULL,
      local_time TEXT NOT NULL,
      status TEXT NOT NULL,
      recorded_at INTEGER NOT NULL,
      PRIMARY KEY (medication_id, local_date, local_time)
    );

    CREATE TABLE wellbeing_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      local_date TEXT NOT NULL,
      local_time TEXT NOT NULL,
      logged_at INTEGER NOT NULL,
      level TEXT NOT NULL,
      note TEXT,
      source TEXT NOT NULL DEFAULT 'quick',
      symptom_entry_id INTEGER
    );
    CREATE INDEX wellbeing_logs_by_date ON wellbeing_logs (local_date, local_time);

    CREATE TABLE appointments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      kind TEXT NOT NULL,
      title TEXT,
      local_date TEXT NOT NULL,
      local_time TEXT,
      location TEXT,
      notes TEXT,
      reminder_offset_min INTEGER,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );

    CREATE TABLE reminders (
      kind TEXT PRIMARY KEY NOT NULL,
      enabled INTEGER NOT NULL DEFAULT 0,
      config TEXT NOT NULL DEFAULT '{}'
    );
    INSERT INTO reminders (kind, enabled)
      SELECT 'hydration', reminders_hydration FROM profile WHERE id = 1;
    INSERT INTO reminders (kind, enabled)
      SELECT 'medications', reminders_medications FROM profile WHERE id = 1;

    CREATE TABLE dashboard_preferences (
      key TEXT PRIMARY KEY NOT NULL,
      value TEXT NOT NULL
    );
    INSERT INTO dashboard_preferences (key, value)
      SELECT 'cardVisibility', json_group_object(
        CASE card_id WHEN 'records' THEN 'appointments' WHEN 'symptoms' THEN 'wellbeing' ELSE card_id END,
        json('false'))
      FROM hidden_home_cards
      HAVING count(*) > 0;
    DROP TABLE hidden_home_cards;
  `,
};
