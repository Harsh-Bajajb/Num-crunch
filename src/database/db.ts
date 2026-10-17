import * as SQLite from 'expo-sqlite';
import { MIGRATIONS } from './migrations';

export const DB_NAME = 'finance_tracker.db';

let dbInstance: SQLite.SQLiteDatabase | null = null;
let initPromise: Promise<SQLite.SQLiteDatabase> | null = null;

export async function getDatabase(): Promise<SQLite.SQLiteDatabase> {
  if (dbInstance) {
    return dbInstance;
  }
  if (initPromise) {
    return initPromise;
  }
  initPromise = (async () => {
    try {
      const db = await SQLite.openDatabaseAsync(DB_NAME);
      await db.execAsync('PRAGMA foreign_keys = ON;');

      // Get current version
      const versionResult = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
      const currentVersion = versionResult?.user_version ?? 0;

      // Run pending migrations
      for (const migration of MIGRATIONS) {
        if (migration.version > currentVersion) {
          await db.withTransactionAsync(async () => {
            await migration.up(db);
            await db.execAsync(`PRAGMA user_version = ${migration.version};`);
          });
        }
      }

      dbInstance = db;
      return db;
    } catch (e) {
      initPromise = null;
      dbInstance = null;
      throw e;
    }
  })();

  return initPromise;
}

export async function closeDatabase(): Promise<void> {
  if (dbInstance) {
    await dbInstance.closeAsync();
    dbInstance = null;
    initPromise = null;
  }
}
