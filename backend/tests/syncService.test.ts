jest.mock('../src/db/pool.js', () => ({ pool: { connect: jest.fn() } }));
jest.mock('../src/modules/accounts/accounts.repository.js', () => ({
  AccountsRepository: { upsertFromSync: jest.fn(), softDelete: jest.fn() },
}));
jest.mock('../src/modules/categories/categories.repository.js', () => ({
  CategoriesRepository: { upsertFromSync: jest.fn(), softDelete: jest.fn() },
}));
jest.mock('../src/modules/transactions/transactions.repository.js', () => ({
  TransactionsRepository: { upsertFromSync: jest.fn(), softDelete: jest.fn() },
}));

import { pool } from '../src/db/pool';
import { AccountsRepository } from '../src/modules/accounts/accounts.repository';
import { SyncService } from '../src/modules/sync/sync.service';

type Row = Record<string, unknown>;
let current: (Row & { user_id: string; revision: number; deleted_at: string | null }) | null;
let cursor: number;
let snapshot: typeof current;

const client = {
  release: jest.fn(),
  query: jest.fn(async (sql: string, values: unknown[] = []) => {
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
      return { rows: current?.user_id === values[0] && current.id === values[1] ? [{ ...current }] : [], rowCount: current ? 1 : 0 };
    }
    if (sql.startsWith('INSERT INTO sync_changes')) {
      cursor += 1;
      return { rows: [{ cursor: String(cursor) }], rowCount: 1 };
    }
    if (sql.startsWith('SELECT COALESCE(MAX(cursor)')) {
      return { rows: [{ cursor: String(cursor) }], rowCount: 1 };
    }
    throw new Error(`Unexpected SQL in test: ${sql}`);
  }),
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
  jest.clearAllMocks();
  (pool.connect as jest.Mock).mockResolvedValue(client);
  (AccountsRepository.upsertFromSync as jest.Mock).mockImplementation(async (_client, userId: string, data: Row) => {
    const nextRevision = current?.user_id === userId ? current.revision + 1 : 1;
    current = { ...data, user_id: userId, revision: nextRevision, deleted_at: null };
  });
  (AccountsRepository.softDelete as jest.Mock).mockImplementation(async (_client, userId: string, id: string, revision: number) => {
    if (current?.user_id === userId && current.id === id) current = { ...current, deleted_at: '2026-01-02T00:00:00.000Z', revision };
  });
});

describe('server sync push rules', () => {
  it('creates an entity at revision one and records the change cursor', async () => {
    const result = await SyncService.push('user-1', [{
      changeId: 1, entity: 'account', id: 'a1', operation: 'upsert', baseRevision: 0, data: account,
    }]);

    expect(result.accepted).toEqual([{ changeId: 1, entity: 'account', id: 'a1', revision: 1, cursor: 1 }]);
    expect(result.conflicts).toEqual([]);
    expect(client.query).toHaveBeenCalledWith('COMMIT');
  });

  it('accepts a duplicate retry without creating another server revision', async () => {
    current = { ...account, user_id: 'user-1', revision: 3, deleted_at: null };
    cursor = 8;

    const result = await SyncService.push('user-1', [{
      changeId: 2, entity: 'account', id: 'a1', operation: 'upsert', baseRevision: 1, data: account,
    }]);

    expect(result.accepted[0]).toMatchObject({ changeId: 2, revision: 3, cursor: 8 });
    expect(AccountsRepository.upsertFromSync).not.toHaveBeenCalled();
    expect(client.query).toHaveBeenCalledWith('COMMIT');
  });

  it('returns a conflict for a stale edit whose payload differs from the server', async () => {
    current = { ...account, name: 'Bank', user_id: 'user-1', revision: 3, deleted_at: null };

    const result = await SyncService.push('user-1', [{
      changeId: 3, entity: 'account', id: 'a1', operation: 'upsert', baseRevision: 1, data: account,
    }]);

    expect(result.conflicts).toEqual([{
      changeId: 3, entity: 'account', id: 'a1', serverRecord: expect.objectContaining({ name: 'Bank', revision: 3 }),
    }]);
    expect(result.accepted).toEqual([]);
  });

  it('increments the revision and emits a tombstone on delete', async () => {
    current = { ...account, user_id: 'user-1', revision: 2, deleted_at: null };

    const result = await SyncService.push('user-1', [{
      changeId: 4, entity: 'account', id: 'a1', operation: 'delete', baseRevision: 2,
    }]);

    expect(result.accepted[0]).toMatchObject({ changeId: 4, revision: 3, cursor: 1 });
    expect(current).toMatchObject({ deleted_at: expect.any(String), revision: 3 });
  });

  it('accepts a repeated delete against an existing tombstone', async () => {
    current = { ...account, user_id: 'user-1', revision: 3, deleted_at: '2026-01-02T00:00:00.000Z' };
    cursor = 7;

    const result = await SyncService.push('user-1', [{
      changeId: 5, entity: 'account', id: 'a1', operation: 'delete', baseRevision: 2,
    }]);

    expect(result.accepted[0]).toMatchObject({ revision: 3, cursor: 7 });
    expect(AccountsRepository.softDelete).not.toHaveBeenCalled();
  });

  it('rejects a mismatched payload id and rolls the batch back', async () => {
    await expect(SyncService.push('user-1', [{
      changeId: 6, entity: 'account', id: 'a1', operation: 'upsert', baseRevision: 0,
      data: { ...account, id: 'different' },
    }])).rejects.toMatchObject({ code: 'INVALID_SYNC_RECORD' });

    expect(client.query).toHaveBeenCalledWith('ROLLBACK');
    expect(client.release).toHaveBeenCalled();
  });

  it('rejects malformed rows and does not leave earlier rows from a batch committed', async () => {
    await expect(SyncService.push('user-1', [
      { changeId: 7, entity: 'account', id: 'a1', operation: 'upsert', baseRevision: 0, data: account },
      { changeId: 8, entity: 'account', id: 'a2', operation: 'upsert', baseRevision: 0, data: { ...account, id: 'a2', opening_balance_paise: 1.25 } },
    ])).rejects.toMatchObject({ code: 'INVALID_SYNC_RECORD' });

    expect(current).toBeNull();
    expect(client.query).toHaveBeenCalledWith('ROLLBACK');
  });

  it('does not expose a record owned by another user', async () => {
    current = { ...account, user_id: 'user-2', revision: 1, deleted_at: null };

    const result = await SyncService.push('user-1', [{
      changeId: 9, entity: 'account', id: 'a1', operation: 'upsert', baseRevision: 0, data: account,
    }]);

    expect(result.accepted).toHaveLength(1);
    expect(AccountsRepository.upsertFromSync).toHaveBeenCalledWith(client, 'user-1', account);
  });
});
