export interface Migration {
  /** Sequential version starting at 1. Stored in `PRAGMA user_version`. */
  version: number;
  /** Short description for logs and docs. */
  name: string;
  /** SQL applied inside a transaction. Must not contain user data. */
  up: string;
}
