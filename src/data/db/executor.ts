/**
 * The minimal subset of the expo-sqlite `SQLiteDatabase` API used by the data
 * layer. Depending on this interface (and not on expo-sqlite directly) keeps
 * migrations and repositories testable with an in-memory SQLite in Node.
 */
export type SqlValue = string | number | null;

export interface SqlRunResult {
  changes: number;
  lastInsertRowId: number;
}

export interface SqlExecutor {
  /** Runs one or more statements without parameters. Never pass user input here. */
  execAsync(source: string): Promise<void>;
  runAsync(source: string, params: SqlValue[]): Promise<SqlRunResult>;
  getFirstAsync<T>(source: string, params: SqlValue[]): Promise<T | null>;
  getAllAsync<T>(source: string, params: SqlValue[]): Promise<T[]>;
  withTransactionAsync(task: () => Promise<void>): Promise<void>;
  closeAsync(): Promise<void>;
}
