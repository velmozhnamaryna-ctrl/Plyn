import type { Migration } from '@/data/db/migrations/types';

/**
 * Integrity of «Моє здоров’я» without relying on foreign keys.
 *
 * The medical database runs with `foreign_keys` off (as in earlier stages),
 * so the REFERENCES clauses of migration 003 are not enforced. Triggers work
 * regardless of that setting, so this migration:
 *
 * 1. cleans up any dangling references left by earlier builds (a reference
 *    to a missing record is removed; the record itself is kept);
 * 2. rejects writes that would point to a missing record (BEFORE triggers);
 * 3. removes or unlinks dependent rows when a record is deleted (AFTER
 *    triggers), so a deletion is complete even if a caller forgets a step;
 * 4. adds the measurement method to lab results (results measured by
 *    different methods are charted separately);
 * 5. stores the acknowledgement that only test data is entered while the
 *    protection is not verified on devices.
 */
export const medicalMigration004: Migration = {
  version: 4,
  name: 'health_integrity',
  up: `
    UPDATE stone_measurements SET stone_id = NULL, link_certainty = NULL
      WHERE stone_id IS NOT NULL AND (stone_id NOT IN (SELECT id FROM stones) OR link_certainty IS NULL
        OR link_certainty NOT IN ('confirmed', 'probable'));
    UPDATE stone_measurements SET link_certainty = NULL WHERE stone_id IS NULL;
    UPDATE stone_measurements SET examination_id = NULL
      WHERE examination_id IS NOT NULL AND examination_id NOT IN (SELECT id FROM examinations);
    DELETE FROM examination_stones
      WHERE examination_id NOT IN (SELECT id FROM examinations) OR stone_id NOT IN (SELECT id FROM stones);
    DELETE FROM procedure_stones
      WHERE procedure_id NOT IN (SELECT id FROM procedures) OR stone_id NOT IN (SELECT id FROM stones);
    DELETE FROM lab_results WHERE indicator_id NOT IN (SELECT id FROM lab_indicators);
    DELETE FROM attachments
      WHERE NOT ((owner = 'examination' AND owner_id IN (SELECT id FROM examinations))
        OR (owner = 'procedure' AND owner_id IN (SELECT id FROM procedures))
        OR (owner = 'lab-result' AND owner_id IN (SELECT id FROM lab_results)));
    -- A diary mark whose entry is gone stays as an ordinary wellbeing mark.
    UPDATE wellbeing_logs SET symptom_entry_id = NULL, source = 'quick'
      WHERE symptom_entry_id IS NOT NULL AND symptom_entry_id NOT IN (SELECT id FROM symptom_logs);

    ALTER TABLE lab_results ADD COLUMN method TEXT;

    CREATE TABLE health_preferences (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      test_data_acknowledged_at INTEGER
    );

    /* ── Rejecting references to missing records ─────────────────────── */

    CREATE TRIGGER stone_measurements_check_insert BEFORE INSERT ON stone_measurements
    BEGIN
      SELECT RAISE(ABORT, 'integrity: stone not found')
        WHERE NEW.stone_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM stones WHERE id = NEW.stone_id);
      SELECT RAISE(ABORT, 'integrity: link without certainty')
        WHERE (NEW.stone_id IS NULL) <> (NEW.link_certainty IS NULL)
          OR (NEW.link_certainty IS NOT NULL AND NEW.link_certainty NOT IN ('confirmed', 'probable'));
      SELECT RAISE(ABORT, 'integrity: examination not found')
        WHERE NEW.examination_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM examinations WHERE id = NEW.examination_id);
    END;

    CREATE TRIGGER stone_measurements_check_update BEFORE UPDATE OF stone_id, link_certainty, examination_id ON stone_measurements
    BEGIN
      SELECT RAISE(ABORT, 'integrity: stone not found')
        WHERE NEW.stone_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM stones WHERE id = NEW.stone_id);
      SELECT RAISE(ABORT, 'integrity: link without certainty')
        WHERE (NEW.stone_id IS NULL) <> (NEW.link_certainty IS NULL)
          OR (NEW.link_certainty IS NOT NULL AND NEW.link_certainty NOT IN ('confirmed', 'probable'));
      SELECT RAISE(ABORT, 'integrity: examination not found')
        WHERE NEW.examination_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM examinations WHERE id = NEW.examination_id);
    END;

    CREATE TRIGGER examination_stones_check BEFORE INSERT ON examination_stones
    BEGIN
      SELECT RAISE(ABORT, 'integrity: examination not found')
        WHERE NOT EXISTS (SELECT 1 FROM examinations WHERE id = NEW.examination_id);
      SELECT RAISE(ABORT, 'integrity: stone not found') WHERE NOT EXISTS (SELECT 1 FROM stones WHERE id = NEW.stone_id);
    END;

    CREATE TRIGGER procedure_stones_check BEFORE INSERT ON procedure_stones
    BEGIN
      SELECT RAISE(ABORT, 'integrity: procedure not found')
        WHERE NOT EXISTS (SELECT 1 FROM procedures WHERE id = NEW.procedure_id);
      SELECT RAISE(ABORT, 'integrity: stone not found') WHERE NOT EXISTS (SELECT 1 FROM stones WHERE id = NEW.stone_id);
    END;

    CREATE TRIGGER lab_results_check_insert BEFORE INSERT ON lab_results
    BEGIN
      SELECT RAISE(ABORT, 'integrity: indicator not found')
        WHERE NOT EXISTS (SELECT 1 FROM lab_indicators WHERE id = NEW.indicator_id);
    END;

    CREATE TRIGGER lab_results_check_update BEFORE UPDATE OF indicator_id ON lab_results
    BEGIN
      SELECT RAISE(ABORT, 'integrity: indicator not found')
        WHERE NOT EXISTS (SELECT 1 FROM lab_indicators WHERE id = NEW.indicator_id);
    END;

    CREATE TRIGGER wellbeing_logs_check_insert BEFORE INSERT ON wellbeing_logs
    BEGIN
      SELECT RAISE(ABORT, 'integrity: symptom entry not found')
        WHERE NEW.symptom_entry_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM symptom_logs WHERE id = NEW.symptom_entry_id);
    END;

    CREATE TRIGGER wellbeing_logs_check_update BEFORE UPDATE OF symptom_entry_id ON wellbeing_logs
    BEGIN
      SELECT RAISE(ABORT, 'integrity: symptom entry not found')
        WHERE NEW.symptom_entry_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM symptom_logs WHERE id = NEW.symptom_entry_id);
    END;

    CREATE TRIGGER attachments_check BEFORE INSERT ON attachments
    BEGIN
      SELECT RAISE(ABORT, 'integrity: attachment owner not found')
        WHERE NOT ((NEW.owner = 'examination' AND EXISTS (SELECT 1 FROM examinations WHERE id = NEW.owner_id))
          OR (NEW.owner = 'procedure' AND EXISTS (SELECT 1 FROM procedures WHERE id = NEW.owner_id))
          OR (NEW.owner = 'lab-result' AND EXISTS (SELECT 1 FROM lab_results WHERE id = NEW.owner_id)));
    END;

    /* ── Completing deletions ─────────────────────────────────────────── */

    CREATE TRIGGER stones_after_delete AFTER DELETE ON stones
    BEGIN
      UPDATE stone_measurements SET stone_id = NULL, link_certainty = NULL WHERE stone_id = OLD.id;
      DELETE FROM examination_stones WHERE stone_id = OLD.id;
      DELETE FROM procedure_stones WHERE stone_id = OLD.id;
    END;

    CREATE TRIGGER examinations_after_delete AFTER DELETE ON examinations
    BEGIN
      UPDATE stone_measurements SET examination_id = NULL WHERE examination_id = OLD.id;
      DELETE FROM examination_stones WHERE examination_id = OLD.id;
      DELETE FROM attachments WHERE owner = 'examination' AND owner_id = OLD.id;
    END;

    CREATE TRIGGER procedures_after_delete AFTER DELETE ON procedures
    BEGIN
      DELETE FROM procedure_stones WHERE procedure_id = OLD.id;
      DELETE FROM attachments WHERE owner = 'procedure' AND owner_id = OLD.id;
    END;

    CREATE TRIGGER lab_results_after_delete AFTER DELETE ON lab_results
    BEGIN
      DELETE FROM attachments WHERE owner = 'lab-result' AND owner_id = OLD.id;
    END;

    CREATE TRIGGER lab_indicators_after_delete AFTER DELETE ON lab_indicators
    BEGIN
      DELETE FROM lab_results WHERE indicator_id = OLD.id;
    END;

    CREATE TRIGGER symptom_logs_after_delete AFTER DELETE ON symptom_logs
    BEGIN
      DELETE FROM wellbeing_logs WHERE symptom_entry_id = OLD.id;
    END;
  `,
};
