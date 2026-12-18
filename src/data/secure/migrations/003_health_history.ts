import type { Migration } from '@/data/db/migrations/types';

/**
 * «Моє здоров’я»: stones and their measurements, examinations, laboratory
 * results, the symptom diary, procedures and attachments.
 *
 * Only new tables: data of the previous stages is not touched. Wellbeing
 * marks made in the diary stay in `wellbeing_logs` (source 'diary',
 * symptom_entry_id), so there is one record per mark.
 */
export const medicalMigration003: Migration = {
  version: 3,
  name: 'health_history',
  up: `
    CREATE TABLE stones (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      label TEXT,
      detected_on TEXT,
      side TEXT,
      site TEXT,
      zone TEXT,
      location_note TEXT,
      composition_types TEXT NOT NULL DEFAULT '[]',
      composition_unknown INTEGER NOT NULL DEFAULT 0,
      composition_source TEXT,
      composition_source_note TEXT,
      status TEXT NOT NULL DEFAULT 'unknown',
      status_date TEXT,
      notes TEXT,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );

    CREATE TABLE examinations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      kind TEXT NOT NULL,
      kind_note TEXT,
      local_date TEXT NOT NULL,
      facility TEXT,
      conclusion TEXT,
      doctor_recommendations TEXT,
      notes TEXT,
      appointment_id INTEGER,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );
    CREATE INDEX examinations_by_date ON examinations (local_date);

    CREATE TABLE examination_stones (
      examination_id INTEGER NOT NULL REFERENCES examinations (id) ON DELETE CASCADE,
      stone_id INTEGER NOT NULL REFERENCES stones (id) ON DELETE CASCADE,
      PRIMARY KEY (examination_id, stone_id)
    );

    CREATE TABLE stone_measurements (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      local_date TEXT NOT NULL,
      method TEXT,
      dimensions_mm TEXT NOT NULL,
      side TEXT,
      site TEXT,
      zone TEXT,
      location_note TEXT,
      stone_id INTEGER REFERENCES stones (id) ON DELETE SET NULL,
      link_certainty TEXT,
      examination_id INTEGER REFERENCES examinations (id) ON DELETE SET NULL,
      note TEXT,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );
    CREATE INDEX stone_measurements_by_stone ON stone_measurements (stone_id, local_date);

    CREATE TABLE lab_indicators (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      category TEXT NOT NULL,
      specimen TEXT,
      catalog_key TEXT,
      created_at INTEGER NOT NULL
    );

    CREATE TABLE lab_results (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      indicator_id INTEGER NOT NULL REFERENCES lab_indicators (id) ON DELETE CASCADE,
      local_date TEXT NOT NULL,
      value_raw TEXT NOT NULL,
      value_number REAL,
      unit TEXT,
      reference_range TEXT,
      laboratory TEXT,
      doctor_comment TEXT,
      notes TEXT,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );
    CREATE INDEX lab_results_by_indicator ON lab_results (indicator_id, local_date);

    CREATE TABLE symptom_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      local_date TEXT NOT NULL,
      local_time TEXT NOT NULL,
      logged_at INTEGER NOT NULL,
      utc_offset_min INTEGER NOT NULL,
      pain INTEGER CHECK (pain IS NULL OR pain BETWEEN 0 AND 10),
      locations TEXT NOT NULL DEFAULT '[]',
      location_note TEXT,
      duration TEXT,
      symptoms TEXT NOT NULL DEFAULT '[]',
      symptoms_note TEXT,
      notes TEXT,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );
    CREATE INDEX symptom_logs_by_date ON symptom_logs (local_date, local_time);
    CREATE INDEX wellbeing_logs_by_symptom ON wellbeing_logs (symptom_entry_id);

    CREATE TABLE procedures (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      local_date TEXT NOT NULL,
      kind TEXT NOT NULL,
      kind_note TEXT,
      side TEXT,
      facility TEXT,
      result TEXT,
      doctor_recommendations TEXT,
      notes TEXT,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );

    CREATE TABLE procedure_stones (
      procedure_id INTEGER NOT NULL REFERENCES procedures (id) ON DELETE CASCADE,
      stone_id INTEGER NOT NULL REFERENCES stones (id) ON DELETE CASCADE,
      PRIMARY KEY (procedure_id, stone_id)
    );

    CREATE TABLE attachments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      owner TEXT NOT NULL,
      owner_id INTEGER NOT NULL,
      file_name TEXT NOT NULL,
      mime_type TEXT NOT NULL,
      size_bytes INTEGER NOT NULL,
      data BLOB NOT NULL,
      added_at INTEGER NOT NULL
    );
    CREATE INDEX attachments_by_owner ON attachments (owner, owner_id);
  `,
};
