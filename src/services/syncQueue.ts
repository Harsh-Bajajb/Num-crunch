import { SQLiteDatabase } from 'expo-sqlite';
import { SyncEvents } from './syncEvents';

export type SyncEntity = 'account' | 'category' | 'transaction';
export type SyncOperation = 'upsert' | 'delete';

export interface QueuedChange {
  change_id: number;
  entity: SyncEntity;
  record_id: string;
  operation: SyncOperation;
  base_revision: number;
  payload: string;
}

const TABLES: Record<SyncEntity, string> = {
  account: 'accounts',
  category: 'categories',
  transaction: 'transactions',
};

export async function queueSyncChange(
  db: SQLiteDatabase,
  entity: SyncEntity,
  id: string,
  operation: SyncOperation,
  payload: Record<string, unknown>,
  baseRevision?: number
): Promise<void> {
  const tombstone = await db.getFirstAsync<{ revision: number }>(
    'SELECT revision FROM sync_tombstones WHERE entity = ? AND record_id = ?',
    [entity, id]
  );
  if (operation === 'upsert' && tombstone) {
    const currentRevision = baseRevision ?? (await db.getFirstAsync<{ revision: number }>(`SELECT revision FROM ${TABLES[entity]} WHERE id = ?`, [id]))?.revision ?? 0;
    if (currentRevision <= tombstone.revision) {
      throw new Error('This record was deleted on another device. Choose the cloud version in Sync conflicts before editing it.');
    }
  }
  let revision = baseRevision;
  if (revision === undefined) {
    const row = await db.getFirstAsync<{ revision: number }>(`SELECT revision FROM ${TABLES[entity]} WHERE id = ?`, [id]);
    revision = row?.revision ?? 0;
  }

  const existing = await db.getFirstAsync<{ change_id: number; base_revision: number; operation: SyncOperation; payload: string }>(
    'SELECT change_id, base_revision, operation, payload FROM sync_outbox WHERE entity = ? AND record_id = ?',
    [entity, id]
  );

  const now = new Date().toISOString();
  const serializedPayload = JSON.stringify(payload);
  await db.runAsync(
    `INSERT INTO sync_outbox (entity, record_id, operation, base_revision, payload, queued_at)
     VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT(entity, record_id) DO UPDATE SET operation = excluded.operation,
       payload = excluded.payload, queued_at = excluded.queued_at`,
    [entity, id, operation, existing?.base_revision ?? revision, serializedPayload, now]
  );
  SyncEvents.requestSync();
}

export async function queueLocalDelete(db: SQLiteDatabase, entity: SyncEntity, id: string): Promise<void> {
  await db.runAsync('DELETE FROM sync_tombstones WHERE entity = ? AND record_id = ?', [entity, id]);
}

export async function queueCurrentRecord(db: SQLiteDatabase, entity: SyncEntity, id: string): Promise<void> {
  const row = await db.getFirstAsync<Record<string, unknown>>(`SELECT * FROM ${TABLES[entity]} WHERE id = ? AND deleted_at IS NULL`, [id]);
  if (!row) return;
  await queueSyncChange(db, entity, id, 'upsert', row);
}

export async function queueInitialSnapshot(db: SQLiteDatabase): Promise<void> {
  const categories = await db.getAllAsync<Record<string, unknown>>('SELECT * FROM categories WHERE deleted_at IS NULL ORDER BY id');
  const accounts = await db.getAllAsync<Record<string, unknown>>('SELECT * FROM accounts WHERE deleted_at IS NULL ORDER BY id');
  const transactions = await db.getAllAsync<Record<string, unknown>>('SELECT * FROM transactions WHERE deleted_at IS NULL ORDER BY created_at, id');
  for (const row of categories) await queueSyncChange(db, 'category', String(row.id), 'upsert', row, Number(row.revision ?? 0));
  for (const row of accounts) await queueSyncChange(db, 'account', String(row.id), 'upsert', row, Number(row.revision ?? 0));
  for (const row of transactions) await queueSyncChange(db, 'transaction', String(row.id), 'upsert', row, Number(row.revision ?? 0));
}

export const entityTable = TABLES;
