import { SQLiteDatabase } from 'expo-sqlite';
import { queueInitialSnapshot } from '../syncQueue';

describe('initial local-to-cloud snapshot', () => {
  it('queues active records only and filters soft-deleted rows in every entity table', async () => {
    const active = {
      id: 'active', revision: 0, deleted_at: null, created_at: '2026-01-01T00:00:00.000Z',
      name: 'Sample', type: 'expense', is_system: 0, amount_paise: 100, account_id: 'a1', date: '2026-01-01',
    };
    const deleted = {
      id: 'deleted', revision: 0, deleted_at: '2026-01-02T00:00:00.000Z', created_at: '2026-01-01T00:00:00.000Z',
    };
    const statements: string[] = [];
    const queuedPayloads: Record<string, unknown>[] = [];
    const db = {
      getAllAsync: jest.fn(async (sql: string) => {
        statements.push(sql);
        const rows = sql.includes('deleted_at IS NULL') ? [active] : [active, deleted];
        return rows;
      }),
      getFirstAsync: jest.fn(async () => null),
      runAsync: jest.fn(async (sql: string, params?: unknown[]) => {
        if (sql.includes('INSERT INTO sync_outbox')) {
          queuedPayloads.push(JSON.parse(String(params?.[4])) as Record<string, unknown>);
        }
        return { changes: 1, lastInsertRowId: 1 };
      }),
    } as unknown as SQLiteDatabase;

    await queueInitialSnapshot(db);

    expect(statements).toHaveLength(3);
    expect(statements.every((sql) => sql.includes('WHERE deleted_at IS NULL'))).toBe(true);
    expect(queuedPayloads).toHaveLength(3);
    expect(queuedPayloads.every((payload) => payload.id === 'active')).toBe(true);
  });
});
