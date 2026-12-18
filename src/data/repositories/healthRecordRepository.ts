/**
 * Examinations and procedures (with their linked stones) and attachments.
 */
import { releaseGates } from '@/config/releaseGates';
import type { SqlExecutor } from '@/data/db/executor';
import {
  ATTACHMENT_MIME_TYPES,
  ATTACHMENT_OWNERS,
  BODY_SIDES,
  EXAMINATION_KINDS,
  MAX_ATTACHMENT_BYTES,
  PROCEDURE_KINDS,
  type AttachmentMeta,
  type AttachmentMimeType,
  type AttachmentOwner,
  type Examination,
  type ExaminationInput,
  type Procedure,
  type ProcedureInput,
} from '@/types/health';

import { ensureUpdated, nullable, opt, optEnum } from './rowHelpers';

interface ExaminationRow {
  id: number;
  kind: string;
  kind_note: string | null;
  local_date: string;
  facility: string | null;
  conclusion: string | null;
  doctor_recommendations: string | null;
  notes: string | null;
  appointment_id: number | null;
}

interface ProcedureRow {
  id: number;
  local_date: string;
  kind: string;
  kind_note: string | null;
  side: string | null;
  facility: string | null;
  result: string | null;
  doctor_recommendations: string | null;
  notes: string | null;
}

async function linkedStones(db: SqlExecutor, table: 'examination_stones' | 'procedure_stones', column: string) {
  const rows = await db.getAllAsync<{ owner: number; stone_id: number }>(
    `SELECT ${column} AS owner, stone_id FROM ${table} ORDER BY stone_id`,
    [],
  );
  const map = new Map<number, number[]>();
  for (const r of rows) map.set(r.owner, [...(map.get(r.owner) ?? []), r.stone_id]);
  return map;
}

async function replaceLinks(db: SqlExecutor, table: 'examination_stones' | 'procedure_stones', column: string, id: number, stoneIds: number[]) {
  await db.runAsync(`DELETE FROM ${table} WHERE ${column} = ?`, [id]);
  for (const stoneId of [...new Set(stoneIds)]) {
    await db.runAsync(`INSERT INTO ${table} (${column}, stone_id) SELECT ?, id FROM stones WHERE id = ?`, [id, stoneId]);
  }
}

export interface ExaminationRepository {
  list(): Promise<Examination[]>;
  save(input: ExaminationInput, id?: number): Promise<number>;
  /** Also unlinks its measurements and deletes its attachments. */
  remove(id: number): Promise<void>;
}

export function createExaminationRepository(db: SqlExecutor, now: () => number = Date.now): ExaminationRepository {
  return {
    async list() {
      const [rows, links] = await Promise.all([
        db.getAllAsync<ExaminationRow>('SELECT * FROM examinations ORDER BY local_date, id', []),
        linkedStones(db, 'examination_stones', 'examination_id'),
      ]);
      return rows.map(
        (r): Examination => ({
          id: r.id,
          kind: optEnum(EXAMINATION_KINDS, r.kind) ?? 'other',
          kindNote: opt(r.kind_note),
          date: r.local_date,
          facility: opt(r.facility),
          conclusion: opt(r.conclusion),
          doctorRecommendations: opt(r.doctor_recommendations),
          notes: opt(r.notes),
          stoneIds: links.get(r.id) ?? [],
          appointmentId: opt(r.appointment_id),
        }),
      );
    },

    async save(input, id) {
      const values = [
        input.kind,
        nullable(input.kindNote),
        input.date,
        nullable(input.facility),
        nullable(input.conclusion),
        nullable(input.doctorRecommendations),
        nullable(input.notes),
        nullable(input.appointmentId),
      ];
      let savedId = id ?? 0;
      await db.withTransactionAsync(async () => {
        if (id === undefined) {
          const result = await db.runAsync(
            `INSERT INTO examinations (kind, kind_note, local_date, facility, conclusion, doctor_recommendations, notes,
               appointment_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [...values, now(), now()],
          );
          savedId = result.lastInsertRowId;
        } else {
          ensureUpdated(await db.runAsync(
            `UPDATE examinations SET kind = ?, kind_note = ?, local_date = ?, facility = ?, conclusion = ?,
               doctor_recommendations = ?, notes = ?, appointment_id = ?, updated_at = ? WHERE id = ?`,
            [...values, now(), id],
          ));
        }
        await replaceLinks(db, 'examination_stones', 'examination_id', savedId, input.stoneIds);
      });
      return savedId;
    },

    async remove(id) {
      await db.withTransactionAsync(async () => {
        await db.runAsync('UPDATE stone_measurements SET examination_id = NULL WHERE examination_id = ?', [id]);
        await db.runAsync('DELETE FROM examination_stones WHERE examination_id = ?', [id]);
        await db.runAsync("DELETE FROM attachments WHERE owner = 'examination' AND owner_id = ?", [id]);
        await db.runAsync('DELETE FROM examinations WHERE id = ?', [id]);
      });
    },
  };
}

export interface ProcedureRepository {
  list(): Promise<Procedure[]>;
  save(input: ProcedureInput, id?: number): Promise<number>;
  remove(id: number): Promise<void>;
}

export function createProcedureRepository(db: SqlExecutor, now: () => number = Date.now): ProcedureRepository {
  return {
    async list() {
      const [rows, links] = await Promise.all([
        db.getAllAsync<ProcedureRow>('SELECT * FROM procedures ORDER BY local_date, id', []),
        linkedStones(db, 'procedure_stones', 'procedure_id'),
      ]);
      return rows.map(
        (r): Procedure => ({
          id: r.id,
          date: r.local_date,
          kind: optEnum(PROCEDURE_KINDS, r.kind) ?? 'other',
          kindNote: opt(r.kind_note),
          side: optEnum(BODY_SIDES, r.side),
          facility: opt(r.facility),
          result: opt(r.result),
          doctorRecommendations: opt(r.doctor_recommendations),
          notes: opt(r.notes),
          stoneIds: links.get(r.id) ?? [],
        }),
      );
    },

    async save(input, id) {
      const values = [
        input.date,
        input.kind,
        nullable(input.kindNote),
        nullable(input.side),
        nullable(input.facility),
        nullable(input.result),
        nullable(input.doctorRecommendations),
        nullable(input.notes),
      ];
      let savedId = id ?? 0;
      await db.withTransactionAsync(async () => {
        if (id === undefined) {
          const result = await db.runAsync(
            `INSERT INTO procedures (local_date, kind, kind_note, side, facility, result, doctor_recommendations, notes,
               created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [...values, now(), now()],
          );
          savedId = result.lastInsertRowId;
        } else {
          ensureUpdated(await db.runAsync(
            `UPDATE procedures SET local_date = ?, kind = ?, kind_note = ?, side = ?, facility = ?, result = ?,
               doctor_recommendations = ?, notes = ?, updated_at = ? WHERE id = ?`,
            [...values, now(), id],
          ));
        }
        await replaceLinks(db, 'procedure_stones', 'procedure_id', savedId, input.stoneIds);
      });
      return savedId;
    },

    async remove(id) {
      await db.withTransactionAsync(async () => {
        await db.runAsync('DELETE FROM procedure_stones WHERE procedure_id = ?', [id]);
        await db.runAsync("DELETE FROM attachments WHERE owner = 'procedure' AND owner_id = ?", [id]);
        await db.runAsync('DELETE FROM procedures WHERE id = ?', [id]);
      });
    },
  };
}

interface AttachmentRow {
  id: number;
  owner: string;
  owner_id: number;
  file_name: string;
  mime_type: string;
  size_bytes: number;
  added_at: number;
}

export class AttachmentRejectedError extends Error {
  constructor(readonly reason: 'too-large' | 'unsupported-type' | 'empty' | 'disabled') {
    super(`Attachment rejected: ${reason}`);
  }
}

/**
 * Files are stored as BLOBs inside the medical database, so in protected
 * mode they are encrypted by SQLCipher together with everything else and are
 * deleted with it. NOTE: picking a file and showing it may leave temporary
 * copies outside the database; that is not verified on devices yet, so the UI
 * does not offer attachments (see docs/security/encryption-plan.md).
 */
export interface AttachmentRepository {
  list(owner: AttachmentOwner, ownerId: number): Promise<AttachmentMeta[]>;
  add(owner: AttachmentOwner, ownerId: number, file: { fileName: string; mimeType: string; data: Uint8Array }): Promise<number>;
  read(id: number): Promise<Uint8Array | null>;
  remove(id: number): Promise<void>;
}

export function createAttachmentRepository(
  db: SqlExecutor,
  now: () => number = Date.now,
  /** Defaults to the release gate; only tests open it explicitly. */
  options: { allowUploads: boolean } = { allowUploads: releaseGates.attachmentUploads },
): AttachmentRepository {
  return {
    async list(owner, ownerId) {
      const rows = await db.getAllAsync<AttachmentRow>(
        'SELECT id, owner, owner_id, file_name, mime_type, size_bytes, added_at FROM attachments WHERE owner = ? AND owner_id = ? ORDER BY id',
        [owner, ownerId],
      );
      return rows.flatMap((r): AttachmentMeta[] => {
        const o = optEnum(ATTACHMENT_OWNERS, r.owner);
        const mime = optEnum(ATTACHMENT_MIME_TYPES, r.mime_type);
        if (!o || !mime) return [];
        return [{ id: r.id, owner: o, ownerId: r.owner_id, fileName: r.file_name, mimeType: mime, sizeBytes: r.size_bytes, addedAt: r.added_at }];
      });
    },
    async add(owner, ownerId, file) {
      if (!options.allowUploads) throw new AttachmentRejectedError('disabled');
      if (file.data.byteLength === 0) throw new AttachmentRejectedError('empty');
      if (file.data.byteLength > MAX_ATTACHMENT_BYTES) throw new AttachmentRejectedError('too-large');
      if (!(ATTACHMENT_MIME_TYPES as readonly string[]).includes(file.mimeType)) {
        throw new AttachmentRejectedError('unsupported-type');
      }
      const result = await db.runAsync(
        'INSERT INTO attachments (owner, owner_id, file_name, mime_type, size_bytes, data, added_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [owner, ownerId, file.fileName.slice(0, 200), file.mimeType as AttachmentMimeType, file.data.byteLength, file.data, now()],
      );
      return result.lastInsertRowId;
    },
    async read(id) {
      const row = await db.getFirstAsync<{ data: Uint8Array }>('SELECT data FROM attachments WHERE id = ?', [id]);
      return row ? new Uint8Array(row.data) : null;
    },
    async remove(id) {
      await db.runAsync('DELETE FROM attachments WHERE id = ?', [id]);
    },
  };
}

export interface HealthPreferencesRepository {
  /** When the user confirmed entering only made-up data (until devices are verified). */
  testDataAcknowledgedAt(): Promise<number | undefined>;
  acknowledgeTestData(): Promise<void>;
}

export function createHealthPreferencesRepository(db: SqlExecutor, now: () => number = Date.now): HealthPreferencesRepository {
  return {
    async testDataAcknowledgedAt() {
      const row = await db.getFirstAsync<{ test_data_acknowledged_at: number | null }>(
        'SELECT test_data_acknowledged_at FROM health_preferences WHERE id = 1',
        [],
      );
      return row?.test_data_acknowledged_at ?? undefined;
    },
    async acknowledgeTestData() {
      await db.runAsync(
        'INSERT INTO health_preferences (id, test_data_acknowledged_at) VALUES (1, ?) ON CONFLICT (id) DO UPDATE SET test_data_acknowledged_at = excluded.test_data_acknowledged_at',
        [now()],
      );
    },
  };
}
