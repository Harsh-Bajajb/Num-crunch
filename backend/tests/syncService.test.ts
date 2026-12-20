import { beforeEach, describe, it, mock } from 'node:test';
import assert from 'node:assert/strict';
import { pool } from '../src/db/pool.js';
import { AccountsRepository } from '../src/modules/accounts/accounts.repository.js';
import { SyncService } from '../src/modules/sync/sync.service.js';

type Row = Record<string, unknown>;
let current: (Row & { user_id: string; revision: number; deleted_at: string | null }) | null;
let cursor: number;
let snapshot: typeof current;
const queries: string[] = [];
let released = false;
let upsertCalls: Array<{ userId: string; data: Row }> = [];
let softDeleteCalls = 0;

const client = {
  release() {
    released = true;
  },
  async query(sql: string, values: unknown[] = []) {
    queries.push(sql);
    if (sql === 'BEGIN') {
      snapshot = current ? { ...current } : null;
      return { rows: [], rowCount: null };
    }
    if (sql === 'COMMIT') return { rows: [], rowCount: null };
    if (sql.includes('pg_advisory_xact_lock')) return { rows: [], rowCount: null };
    if (sql === 'ROLLBACK') {
      current = snapshot;
      return { rows: [], rowCount: null };
    }
    if (sql.startsWith('SELECT * FROM ') && sql.includes('WHERE user_id = $1 AND id = $2')) {
      return {
        rows: current?.user_id === values[0] && current.id === values[1] ? [{ ...current }] : [],
        rowCount: current ? 1 : 0,
      };
    }
    if (sql.startsWith('INSERT INTO sync_changes')) {
      cursor += 1;
      return { rows: [{ cursor: String(cursor) }], rowCount: 1 };
    }
    if (sql.startsWith('SELECT COALESCE(MAX(cursor)')) {
      return { rows: [{ cursor: String(cursor) }], rowCount: 1 };
    }
    throw new Error(`Unexpected SQL in test: ${sql}`);
  },
};

const account = {
  id: 'a1', name: 'Cash', type: 'cash', opening_balance_paise: 0,
  color: '#564CE0', icon: 'wallet-outline',
  created_at: '2026-01-01T00:00:00.000Z', updated_at: '2026-01-01T00:00:00.000Z',
};

beforeEach(() => {
  current = null;
  cursor = 0;
  snapshot = null;
  queries.length = 0;
  released = false;
  upsertCalls = [];
  softDeleteCalls = 0;
  mock.restoreAll();
  mock.method(pool, 'connect', async () => client);
  mock.method(AccountsRepository, 'upsertFromSync', async (_client: unknown, userId: string, data: Row) => {
    upsertCalls.push({ userId, data });
    const nextRevision = current?.user_id === userId ? current.revision + 1 : 1;
    current = { ...data, user_id: userId, revision: nextRevision, deleted_at: null };
  });
  mock.method(AccountsRepository, 'softDelete', async (_client: unknown, userId: string, id: string, revision: number) => {
    softDeleteCalls += 1;
    if (current?.user_id === userId && current.id === id) {
      current = { ...current, deleted_at: '2026-01-02T00:00:00.000Z', revision };
    }
  });
});

describe('server sync push rules', () => {
  it('creates an entity at revision one and records the change cursor', async () => {
    const result = await SyncService.push('user-1', [{
      changeId: 1, entity: 'account', id: 'a1', operation: 'upsert', baseRevision: 0, data: account,
    }]);

    assert.deepEqual(result.accepted, [{ changeId: 1, entity: 'account', id: 'a1', revision: 1, cursor: 1 }]);
    assert.deepEqual(result.conflicts, []);
    assert.equal(queries.includes('COMMIT'), true);
  });

  it('accepts a duplicate retry without creating another server revision', async () => {
    current = { ...account, user_id: 'user-1', revision: 3, deleted_at: null };
    cursor = 8;

    const result = await SyncService.push('user-1', [{
      changeId: 2, entity: 'account', id: 'a1', operation: 'upsert', baseRevision: 1, data: account,
    }]);

    assert.equal(result.accepted[0]?.changeId, 2);
    assert.equal(result.accepted[0]?.revision, 3);
    assert.equal(result.accepted[0]?.cursor, 8);
    assert.equal(upsertCalls.length, 0);
    assert.equal(queries.includes('COMMIT'), true);
  });

  it('returns a conflict for a stale edit whose payload differs from the server', async () => {
    current = { ...account, name: 'Bank', user_id: 'user-1', revision: 3, deleted_at: null };

    const result = await SyncService.push('user-1', [{
      changeId: 3, entity: 'account', id: 'a1', operation: 'upsert', baseRevision: 1, data: account,
    }]);

    assert.equal(result.conflicts.length, 1);
    assert.equal(result.conflicts[0]?.changeId, 3);
    assert.equal(result.conflicts[0]?.serverRecord?.name, 'Bank');
    assert.equal(result.conflicts[0]?.serverRecord?.revision, 3);
    assert.deepEqual(result.accepted, []);
  });

  it('increments the revision and emits a tombstone on delete', async () => {
    current = { ...account, user_id: 'user-1', revision: 2, deleted_at: null };

    const result = await SyncService.push('user-1', [{
      changeId: 4, entity: 'account', id: 'a1', operation: 'delete', baseRevision: 2,
    }]);

    assert.equal(result.accepted[0]?.changeId, 4);
    assert.equal(result.accepted[0]?.revision, 3);
    assert.equal(result.accepted[0]?.cursor, 1);
    assert.equal(typeof current?.deleted_at, 'string');
    assert.equal(current?.revision, 3);
  });

  it('accepts a repeated delete against an existing tombstone', async () => {
    current = { ...account, user_id: 'user-1', revision: 3, deleted_at: '2026-01-02T00:00:00.000Z' };
    cursor = 7;

    const result = await SyncService.push('user-1', [{
      changeId: 5, entity: 'account', id: 'a1', operation: 'delete', baseRevision: 2,
    }]);

    assert.equal(result.accepted[0]?.revision, 3);
    assert.equal(result.accepted[0]?.cursor, 7);
    assert.equal(softDeleteCalls, 0);
  });

  it('rejects a mismatched payload id and rolls the batch back', async () => {
    await assert.rejects(
      SyncService.push('user-1', [{
        changeId: 6, entity: 'account', id: 'a1', operation: 'upsert', baseRevision: 0,
        data: { ...account, id: 'different' },
      }]),
      { code: 'INVALID_SYNC_RECORD' },
    );

    assert.equal(queries.includes('ROLLBACK'), true);
    assert.equal(released, true);
  });

  it('rejects malformed rows and does not leave earlier rows from a batch committed', async () => {
    await assert.rejects(
      SyncService.push('user-1', [
        { changeId: 7, entity: 'account', id: 'a1', operation: 'upsert', baseRevision: 0, data: account },
        { changeId: 8, entity: 'account', id: 'a2', operation: 'upsert', baseRevision: 0, data: { ...account, id: 'a2', opening_balance_paise: 1.25 } },
      ]),
      { code: 'INVALID_SYNC_RECORD' },
    );

    assert.equal(current, null);
    assert.equal(queries.includes('ROLLBACK'), true);
  });

  it('does not expose a record owned by another user', async () => {
    current = { ...account, user_id: 'user-2', revision: 1, deleted_at: null };

    const result = await SyncService.push('user-1', [{
      changeId: 9, entity: 'account', id: 'a1', operation: 'upsert', baseRevision: 0, data: account,
    }]);

    assert.equal(result.accepted.length, 1);
    assert.equal(upsertCalls.length, 1);
    assert.equal(upsertCalls[0]?.userId, 'user-1');
    assert.deepEqual(upsertCalls[0]?.data, account);
  });
});
