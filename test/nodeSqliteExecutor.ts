/// <reference types="node" />
/**
 * Test-only adapters implementing the app's SqlExecutor on top of real SQLite
 * engines in Node:
 *  - `node:sqlite` (plain SQLite, Node.js 22.13+);
 *  - `better-sqlite3-multiple-ciphers` configured in SQLCipher mode, to test
 *    the encryption flow against real SQLCipher-compatible encryption.
 */
import { DatabaseSync } from 'node:sqlite';

import type { SqlExecutor, SqlValue } from '@/data/db/executor';

/** Common synchronous API of node:sqlite and better-sqlite3. */
interface RawStatement {
  run(...params: SqlValue[]): { changes: number | bigint; lastInsertRowid: number | bigint };
  get(...params: SqlValue[]): unknown;
  all(...params: SqlValue[]): unknown[];
}
export interface RawDatabase {
  exec(sql: string): unknown;
  prepare(sql: string): RawStatement;
  close(): unknown;
}

export interface TestDatabase extends SqlExecutor {
  raw: RawDatabase;
}

/** better-sqlite3 binds BLOBs only from Buffers. */
const bindable = (params: SqlValue[]): SqlValue[] =>
  params.map((p) => (p instanceof Uint8Array && !Buffer.isBuffer(p) ? Buffer.from(p.buffer, p.byteOffset, p.byteLength) : p));

export function wrapRawDatabase<R extends RawDatabase>(raw: R): TestDatabase & { raw: R } {
  let closed = false;
  return {
    raw,
    async execAsync(source) {
      raw.exec(source);
    },
    async runAsync(source, params: SqlValue[]) {
      const result = raw.prepare(source).run(...bindable(params));
      return { changes: Number(result.changes), lastInsertRowId: Number(result.lastInsertRowid) };
    },
    async getFirstAsync<T>(source: string, params: SqlValue[]) {
      return (raw.prepare(source).get(...bindable(params)) as T | undefined) ?? null;
    },
    async getAllAsync<T>(source: string, params: SqlValue[]) {
      return raw.prepare(source).all(...bindable(params)) as T[];
    },
    async withTransactionAsync(task) {
      raw.exec('BEGIN');
      try {
        await task();
        raw.exec('COMMIT');
      } catch (error) {
        raw.exec('ROLLBACK');
        throw error;
      }
    },
    async closeAsync() {
      if (!closed) {
        closed = true;
        raw.close();
      }
    },
  };
}

export function createTestDatabase(path = ':memory:') {
  return wrapRawDatabase(new DatabaseSync(path) as unknown as RawDatabase & DatabaseSync);
}
