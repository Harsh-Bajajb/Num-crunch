import type { PoolClient } from 'pg';
import { pool } from '../../db/pool.js';
import { ApiError } from '../../shared/errors.js';
import { AccountsRepository } from '../accounts/accounts.repository.js';
import { CategoriesRepository } from '../categories/categories.repository.js';
import { TransactionsRepository } from '../transactions/transactions.repository.js';
import { parseEntityData } from './sync.schema.js';
import { serverRecordMatches } from './sync.protocol.js';

type Entity = 'account' | 'category' | 'transaction';
type Operation = 'upsert' | 'delete';

interface PushChange {
  changeId: number;
  entity: Entity;
  id: string;
  operation: Operation;
  baseRevision: number;
  data?: unknown;
}

const tables: Record<Entity, string> = {
  account: 'accounts',
  category: 'categories',
  transaction: 'transactions',
};

function normalizeRecord(entity: Entity, row: Record<string, unknown>) {
  const record = { ...row };
  for (const key of ['created_at', 'updated_at', 'deleted_at']) {
    const value = record[key];
    if (value instanceof Date) record[key] = value.toISOString();
  }
  if (entity === 'account') record.opening_balance_paise = Number(record.opening_balance_paise);
  if (entity === 'transaction') record.amount_paise = Number(record.amount_paise);
  if (entity === 'category') record.is_system = record.is_system ? 1 : 0;
  record.revision = Number(record.revision);
  delete record.user_id;
  return record;
}

async function currentRecord(client: PoolClient, userId: string, entity: Entity, id: string) {
  const table = tables[entity];
  const result = await client.query<Record<string, unknown>>(
    `SELECT * FROM ${table} WHERE user_id = $1 AND id = $2`,
    [userId, id]
  );
  const row = result.rows[0];
  return row ? normalizeRecord(entity, row) : null;
}

async function logChange(
  client: PoolClient,
  userId: string,
  entity: Entity,
  id: string,
  operation: Operation,
  revision: number,
  payload: Record<string, unknown> | null
) {
  const result = await client.query<{ cursor: string }>(
    `INSERT INTO sync_changes (user_id,entity,record_id,operation,revision,payload)
     VALUES ($1,$2,$3,$4,$5,$6) RETURNING cursor`,
    [userId, entity, id, operation, revision, payload]
  );
  return Number(result.rows[0]!.cursor);
}

export const SyncService = {
  async push(userId: string, changes: PushChange[]) {
    const client = await pool.connect();
    const accepted: { changeId: number; entity: Entity; id: string; revision: number; cursor: number }[] = [];
    const conflicts: { changeId: number; entity: Entity; id: string; serverRecord: Record<string, unknown> | null }[] = [];
    try {
      await client.query('BEGIN');
      // BIGSERIAL values are allocated before commit. Serialize pushes per user so
      // a later cursor cannot become visible before an earlier cursor for that user.
      await client.query("SELECT pg_advisory_xact_lock(hashtextextended('numcrunch-sync:' || $1, 0))", [userId]);
      for (const change of changes) {
        const current = await currentRecord(client, userId, change.entity, change.id);
        const revision = current ? Number(current.revision) : 0;
        const parsed = change.operation === 'upsert' ? parseEntityData(change.entity, change.data) : null;
        if (change.operation === 'upsert' && (!parsed?.success || parsed.data.id !== change.id)) {
          throw new ApiError(400, parsed?.success ? 'Record ID did not match its change.' : parsed?.error.issues[0]?.message ?? 'Invalid finance record.', 'INVALID_SYNC_RECORD');
        }
        if (revision !== change.baseRevision) {
          const idempotent = change.operation === 'delete' ? Boolean(current?.deleted_at) : parsed?.success && serverRecordMatches(change.entity, parsed.data, current);
          if (idempotent) {
            const latestCursor = await client.query<{ cursor: string }>(
              `SELECT COALESCE(MAX(cursor),0)::text AS cursor FROM sync_changes WHERE user_id=$1 AND entity=$2 AND record_id=$3`,
              [userId, change.entity, change.id]
            );
            accepted.push({ changeId: change.changeId, entity: change.entity, id: change.id, revision, cursor: Number(latestCursor.rows[0]?.cursor ?? 0) });
            continue;
          }
          conflicts.push({ changeId: change.changeId, entity: change.entity, id: change.id, serverRecord: current });
          continue;
        }

        if (change.operation === 'delete') {
          if (!current || current.deleted_at) {
            accepted.push({ changeId: change.changeId, entity: change.entity, id: change.id, revision, cursor: 0 });
            continue;
          }
          const nextRevision = revision + 1;
          if (change.entity === 'account') await AccountsRepository.softDelete(client, userId, change.id, nextRevision);
          else if (change.entity === 'category') await CategoriesRepository.softDelete(client, userId, change.id, nextRevision);
          else await TransactionsRepository.softDelete(client, userId, change.id, nextRevision);
          const deleted = await currentRecord(client, userId, change.entity, change.id);
          const cursor = await logChange(client, userId, change.entity, change.id, 'delete', nextRevision, deleted);
          accepted.push({ changeId: change.changeId, entity: change.entity, id: change.id, revision: nextRevision, cursor });
          continue;
        }

        const data = parsed!.data as Record<string, any>;
        if (change.entity === 'account') await AccountsRepository.upsertFromSync(client, userId, data);
        else if (change.entity === 'category') await CategoriesRepository.upsertFromSync(client, userId, data);
        else await TransactionsRepository.upsertFromSync(client, userId, data);
        const updated = await currentRecord(client, userId, change.entity, change.id);
        const nextRevision = Number(updated!.revision);
        const cursor = await logChange(client, userId, change.entity, change.id, 'upsert', nextRevision, updated);
        accepted.push({ changeId: change.changeId, entity: change.entity, id: change.id, revision: nextRevision, cursor });
      }
      await client.query('COMMIT');
      return { accepted, conflicts };
    } catch (error) {
      await client.query('ROLLBACK').catch(() => undefined);
      throw error;
    } finally {
      client.release();
    }
  },

  async pull(userId: string, cursor: number, limit: number) {
    const result = await pool.query<{
      cursor: string;
      entity: Entity;
      record_id: string;
      operation: Operation;
      revision: string;
      payload: Record<string, unknown> | null;
    }>(
      `SELECT cursor,entity,record_id,operation,revision,payload
       FROM sync_changes WHERE user_id=$1 AND cursor>$2 ORDER BY cursor ASC LIMIT $3`,
      [userId, cursor, limit]
    );
    const changes = result.rows.map((row) => ({
      cursor: Number(row.cursor),
      entity: row.entity,
      id: row.record_id,
      operation: row.operation,
      revision: Number(row.revision),
      data: row.payload,
    }));
    return {
      changes,
      nextCursor: changes.length ? changes[changes.length - 1]!.cursor : cursor,
      hasMore: changes.length === limit,
    };
  },
};
