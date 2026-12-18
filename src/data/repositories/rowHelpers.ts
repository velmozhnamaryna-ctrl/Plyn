import type { SqlValue } from '@/data/db/executor';
import { isOneOf } from '@/types/profile';

export const opt = <T,>(value: T | null): T | undefined => (value === null ? undefined : value);
export const optEnum = <T extends string>(values: readonly T[], value: string | null): T | undefined =>
  isOneOf(values, value) ? value : undefined;
export const nullable = (value: string | number | undefined): SqlValue => (value === undefined ? null : value);

export function parseJson(text: string | null | undefined): unknown {
  if (!text) return undefined;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return undefined;
  }
}

export const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** The record to update no longer exists (e.g. deleted on another screen). */
export class RecordNotFoundError extends Error {
  constructor() {
    super('Record not found.');
  }
}

/** Throws when an UPDATE matched no row, so a save never silently does nothing. */
export function ensureUpdated(result: { changes: number }): void {
  if (result.changes === 0) throw new RecordNotFoundError();
}
