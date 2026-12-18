import type { SqlExecutor } from '@/data/db/executor';
import {
  BODY_SIDES,
  COMPOSITION_SOURCES,
  IMAGING_METHODS,
  KIDNEY_ZONES,
  LINK_CERTAINTIES,
  STONE_SITES,
  STONE_STATUSES,
  URETER_ZONES,
  type LinkCertainty,
  type Stone,
  type StoneInput,
  type StoneLocation,
  type StoneMeasurement,
  type StoneMeasurementInput,
} from '@/types/health';
import { STONE_TYPES, isOneOf } from '@/types/profile';

import { ensureUpdated, nullable, opt, optEnum, parseJson } from './rowHelpers';

interface StoneRow {
  id: number;
  label: string | null;
  detected_on: string | null;
  side: string | null;
  site: string | null;
  zone: string | null;
  location_note: string | null;
  composition_types: string;
  composition_unknown: number;
  composition_source: string | null;
  composition_source_note: string | null;
  status: string;
  status_date: string | null;
  notes: string | null;
  updated_at: number;
}

interface MeasurementRow {
  id: number;
  local_date: string;
  method: string | null;
  dimensions_mm: string;
  side: string | null;
  site: string | null;
  zone: string | null;
  location_note: string | null;
  stone_id: number | null;
  link_certainty: string | null;
  examination_id: number | null;
  note: string | null;
}

const ZONES = [...KIDNEY_ZONES, ...URETER_ZONES] as const;

function toLocation(r: { side: string | null; site: string | null; zone: string | null; location_note: string | null }): StoneLocation {
  const location: StoneLocation = {};
  const side = optEnum(BODY_SIDES, r.side);
  const site = optEnum(STONE_SITES, r.site);
  const zone = optEnum(ZONES, r.zone);
  if (side) location.side = side;
  if (site) location.site = site;
  if (zone) location.zone = zone;
  if (r.location_note) location.note = r.location_note;
  return location;
}

const locationValues = (l: StoneLocation) => [nullable(l.side), nullable(l.site), nullable(l.zone), nullable(l.note)];

function toStone(r: StoneRow): Stone {
  const types = parseJson(r.composition_types);
  const stone: Stone = {
    id: r.id,
    label: opt(r.label),
    detectedOn: opt(r.detected_on),
    location: toLocation(r),
    composition: {
      types: Array.isArray(types) ? types.filter((t): t is (typeof STONE_TYPES)[number] => isOneOf(STONE_TYPES, t)) : [],
      unknown: r.composition_unknown === 1,
      source: optEnum(COMPOSITION_SOURCES, r.composition_source),
      sourceNote: opt(r.composition_source_note),
    },
    status: optEnum(STONE_STATUSES, r.status) ?? 'unknown',
    statusDate: opt(r.status_date),
    notes: opt(r.notes),
    updatedAt: r.updated_at,
  };
  return stone;
}

function toMeasurement(r: MeasurementRow): StoneMeasurement | null {
  const dims = parseJson(r.dimensions_mm);
  if (!Array.isArray(dims)) return null;
  const dimensionsMm = dims.filter((d): d is number => typeof d === 'number' && Number.isFinite(d));
  if (dimensionsMm.length === 0) return null;
  const certainty = optEnum(LINK_CERTAINTIES, r.link_certainty);
  const linked = r.stone_id !== null && certainty !== undefined;
  return {
    id: r.id,
    date: r.local_date,
    method: optEnum(IMAGING_METHODS, r.method),
    dimensionsMm,
    location: toLocation(r),
    stoneId: linked ? (r.stone_id as number) : undefined,
    linkCertainty: linked ? certainty : undefined,
    examinationId: opt(r.examination_id),
    note: opt(r.note),
  };
}

export interface StoneRepository {
  list(): Promise<Stone[]>;
  save(input: StoneInput, id?: number): Promise<number>;
  /** Deletes the stone; its measurements stay in history, unlinked. */
  remove(id: number): Promise<void>;
  measurements(): Promise<StoneMeasurement[]>;
  saveMeasurement(input: StoneMeasurementInput, id?: number): Promise<number>;
  removeMeasurement(id: number): Promise<void>;
  /** Links (after the user confirmed) or unlinks a measurement. */
  linkMeasurement(id: number, link: { stoneId: number; certainty: LinkCertainty } | null): Promise<void>;
}

export function createStoneRepository(db: SqlExecutor, now: () => number = Date.now): StoneRepository {
  return {
    async list() {
      const rows = await db.getAllAsync<StoneRow>('SELECT * FROM stones ORDER BY id', []);
      return rows.map(toStone);
    },

    async save(input, id) {
      const values = [
        nullable(input.label),
        nullable(input.detectedOn),
        ...locationValues(input.location),
        JSON.stringify(input.composition.unknown ? [] : input.composition.types),
        input.composition.unknown ? 1 : 0,
        nullable(input.composition.source),
        nullable(input.composition.sourceNote),
        input.status,
        nullable(input.statusDate),
        nullable(input.notes),
      ];
      if (id === undefined) {
        const result = await db.runAsync(
          `INSERT INTO stones (label, detected_on, side, site, zone, location_note, composition_types, composition_unknown,
             composition_source, composition_source_note, status, status_date, notes, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [...values, now(), now()],
        );
        return result.lastInsertRowId;
      }
      ensureUpdated(await db.runAsync(
        `UPDATE stones SET label = ?, detected_on = ?, side = ?, site = ?, zone = ?, location_note = ?, composition_types = ?,
           composition_unknown = ?, composition_source = ?, composition_source_note = ?, status = ?, status_date = ?, notes = ?,
           updated_at = ? WHERE id = ?`,
        [...values, now(), id],
      ));
      return id;
    },

    async remove(id) {
      await db.withTransactionAsync(async () => {
        await db.runAsync('UPDATE stone_measurements SET stone_id = NULL, link_certainty = NULL WHERE stone_id = ?', [id]);
        await db.runAsync('DELETE FROM examination_stones WHERE stone_id = ?', [id]);
        await db.runAsync('DELETE FROM procedure_stones WHERE stone_id = ?', [id]);
        await db.runAsync('DELETE FROM stones WHERE id = ?', [id]);
      });
    },

    async measurements() {
      const rows = await db.getAllAsync<MeasurementRow>('SELECT * FROM stone_measurements ORDER BY local_date, id', []);
      return rows.flatMap((r) => toMeasurement(r) ?? []);
    },

    async saveMeasurement(input, id) {
      const linked = input.stoneId !== undefined && input.linkCertainty !== undefined;
      const values = [
        input.date,
        nullable(input.method),
        JSON.stringify(input.dimensionsMm),
        ...locationValues(input.location),
        linked ? (input.stoneId as number) : null,
        linked ? (input.linkCertainty as string) : null,
        nullable(input.examinationId),
        nullable(input.note),
      ];
      if (id === undefined) {
        const result = await db.runAsync(
          `INSERT INTO stone_measurements (local_date, method, dimensions_mm, side, site, zone, location_note, stone_id,
             link_certainty, examination_id, note, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [...values, now(), now()],
        );
        return result.lastInsertRowId;
      }
      ensureUpdated(await db.runAsync(
        `UPDATE stone_measurements SET local_date = ?, method = ?, dimensions_mm = ?, side = ?, site = ?, zone = ?,
           location_note = ?, stone_id = ?, link_certainty = ?, examination_id = ?, note = ?, updated_at = ? WHERE id = ?`,
        [...values, now(), id],
      ));
      return id;
    },

    async removeMeasurement(id) {
      await db.runAsync('DELETE FROM stone_measurements WHERE id = ?', [id]);
    },

    async linkMeasurement(id, link) {
      ensureUpdated(await db.runAsync('UPDATE stone_measurements SET stone_id = ?, link_certainty = ?, updated_at = ? WHERE id = ?', [
        link ? link.stoneId : null,
        link ? link.certainty : null,
        now(),
        id,
      ]));
    },
  };
}
