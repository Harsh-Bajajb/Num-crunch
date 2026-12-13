import { accountSyncSchema } from '../src/modules/accounts/account.schema';
import { categorySyncSchema } from '../src/modules/categories/category.schema';
import { transactionSyncSchema } from '../src/modules/transactions/transaction.schema';
import { serverRecordMatches } from '../src/modules/sync/sync.protocol';
import { pullQuerySchema, pushSchema } from '../src/modules/sync/sync.schema';

const account = {
  id: 'a1', name: 'Cash', type: 'cash', opening_balance_paise: 0,
  created_at: '2026-01-01T00:00:00.000Z', updated_at: '2026-01-01T00:00:00.000Z',
};
const category = { id: 'c1', name: 'Food', type: 'expense', is_system: 0, created_at: '2026-01-01T00:00:00.000Z' };
const transaction = {
  id: 't1', type: 'expense', amount_paise: 1, account_id: 'a1', date: '2026-01-01',
  created_at: '2026-01-01T00:00:00.000Z', updated_at: '2026-01-01T00:00:00.000Z',
};

describe('sync entity schemas', () => {
  it('accepts the minimum valid account and permits signed opening balances', () => {
    expect(accountSyncSchema.safeParse(account).success).toBe(true);
    expect(accountSyncSchema.safeParse({ ...account, opening_balance_paise: -100 }).success).toBe(true);
  });

  it.each([
    [{ ...account, name: '   ' }, 'blank account name'],
    [{ ...account, type: 'unknown' }, 'unsupported account type'],
    [{ ...account, opening_balance_paise: 1.5 }, 'fractional account balance'],
    [{ ...account, opening_balance_paise: Number.MAX_SAFE_INTEGER + 1 }, 'unsafe account balance'],
    [{ ...account, id: 'x'.repeat(129) }, 'oversized account id'],
  ])('rejects invalid account: %s', (data) => {
    expect(accountSyncSchema.safeParse(data).success).toBe(false);
  });

  it('accepts categories with optional update timestamps', () => {
    expect(categorySyncSchema.safeParse(category).success).toBe(true);
    expect(categorySyncSchema.safeParse({ ...category, updated_at: '2026-01-02T00:00:00Z' }).success).toBe(true);
  });

  it.each([
    [{ ...category, name: '' }, 'blank category name'],
    [{ ...category, type: 'transfer' }, 'invalid category type'],
    [{ ...category, is_system: 2 }, 'invalid system flag'],
    [{ ...category, updated_at: 'yesterday' }, 'invalid update timestamp'],
  ])('rejects invalid category: %s', (data) => {
    expect(categorySyncSchema.safeParse(data).success).toBe(false);
  });

  it('accepts income and expense transactions with positive safe integer amounts', () => {
    expect(transactionSyncSchema.safeParse(transaction).success).toBe(true);
    expect(transactionSyncSchema.safeParse({ ...transaction, type: 'income', amount_paise: Number.MAX_SAFE_INTEGER }).success).toBe(true);
    expect(transactionSyncSchema.safeParse({ ...transaction, date: '2024-02-29' }).success).toBe(true);
  });

  it.each([
    [{ ...transaction, amount_paise: 0 }, 'zero amount'],
    [{ ...transaction, amount_paise: -1 }, 'negative amount'],
    [{ ...transaction, amount_paise: 2.5 }, 'fractional amount'],
    [{ ...transaction, amount_paise: Number.MAX_SAFE_INTEGER + 1 }, 'unsafe amount'],
    [{ ...transaction, type: 'other' }, 'unknown transaction type'],
    [{ ...transaction, date: '2026-02-30' }, 'impossible calendar date'],
    [{ ...transaction, date: '2100-02-29' }, 'non-leap century date'],
    [{ ...transaction, date: '0000-01-01' }, 'year zero'],
    [{ ...transaction, type: 'transfer', to_account_id: 'a1' }, 'self transfer'],
    [{ ...transaction, type: 'transfer' }, 'transfer without destination'],
    [{ ...transaction, expense_purpose: 'shared', people_count: 1 }, 'shared expense with one person'],
    [{ ...transaction, expense_purpose: 'shared' }, 'shared expense without participant count'],
    [{ ...transaction, people_count: 2 }, 'participant count without shared expense'],
    [{ ...transaction, type: 'income', expense_purpose: 'myself' }, 'expense metadata on income'],
    [{ ...transaction, created_at: 'invalid' }, 'invalid creation timestamp'],
  ])('rejects invalid transaction: %s', (data) => {
    expect(transactionSyncSchema.safeParse(data).success).toBe(false);
  });
});

describe('server conflict idempotency', () => {
  it('treats an identical retry as applied even when the revision has moved', () => {
    const row = { id: 'a1', name: 'Cash', type: 'cash', opening_balance_paise: '0', color: '#564CE0', icon: 'wallet-outline' };
    expect(serverRecordMatches('account', { ...row, opening_balance_paise: 0 }, row)).toBe(true);
  });

  it('does not treat a deleted row as an idempotent upsert', () => {
    const row = { id: 'a1', name: 'Cash', type: 'cash', opening_balance_paise: 0, deleted_at: '2026-01-02T00:00:00Z' };
    expect(serverRecordMatches('account', row, row)).toBe(false);
  });

  it.each([
    ['account', { id: 'a1', name: 'Cash', type: 'cash', opening_balance_paise: 0, color: '#fff', icon: 'wallet' }, { id: 'a1', name: 'Cash', type: 'cash', opening_balance_paise: 0, color: '#000', icon: 'wallet' }],
    ['category', { id: 'c1', name: 'Food', type: 'expense', icon: 'food', color: '#fff', is_system: 1 }, { id: 'c1', name: 'Food', type: 'expense', icon: 'food', color: '#fff', is_system: 0 }],
    ['transaction', { id: 't1', type: 'expense', amount_paise: 10, account_id: 'a1', category_id: 'c1', date: '2026-01-01' }, { id: 't1', type: 'expense', amount_paise: 10, account_id: 'a2', category_id: 'c1', date: '2026-01-01' }],
  ] as const)('reports a conflict when relevant %s fields differ', (entity, incoming, current) => {
    expect(serverRecordMatches(entity, incoming, current)).toBe(false);
  });

  it('normalizes null and missing optional fields for transaction equality', () => {
    const incoming = { id: 't1', type: 'expense', amount_paise: 10, account_id: 'a1', date: '2026-01-01' };
    const current = { ...incoming, category_id: null, note: null, to_account_id: null };
    expect(serverRecordMatches('transaction', incoming, current)).toBe(true);
  });
});

describe('sync request envelopes', () => {
  const change = { changeId: 1, entity: 'transaction', id: 't1', operation: 'delete', baseRevision: 0 };

  it('accepts a valid delete and enforces the maximum batch size', () => {
    expect(pushSchema.safeParse({ changes: [change] }).success).toBe(true);
    expect(pushSchema.safeParse({ changes: Array.from({ length: 100 }, (_, index) => ({ ...change, changeId: index + 1 })) }).success).toBe(true);
  });

  it.each([
    [{ changes: [] }, 'empty push'],
    [{ changes: Array.from({ length: 101 }, (_, index) => ({ ...change, changeId: index + 1 })) }, 'oversized batch'],
    [{ changes: [{ ...change, changeId: 0 }] }, 'non-positive change id'],
    [{ changes: [{ ...change, entity: 'user' }] }, 'unsupported entity'],
    [{ changes: [{ ...change, operation: 'merge' }] }, 'unsupported operation'],
    [{ changes: [{ ...change, baseRevision: -1 }] }, 'negative base revision'],
  ])('rejects %s', (data) => {
    expect(pushSchema.safeParse(data).success).toBe(false);
  });

  it('defaults pull pagination and accepts its inclusive limit boundaries', () => {
    expect(pullQuerySchema.parse({})).toEqual({ cursor: 0, limit: 200 });
    expect(pullQuerySchema.parse({ cursor: '0', limit: '1' })).toEqual({ cursor: 0, limit: 1 });
    expect(pullQuerySchema.parse({ cursor: '5', limit: '500' })).toEqual({ cursor: 5, limit: 500 });
  });

  it.each([
    [{ cursor: '-1' }, 'negative cursor'],
    [{ cursor: '1.5' }, 'fractional cursor'],
    [{ limit: '0' }, 'zero limit'],
    [{ limit: '501' }, 'oversized limit'],
  ])('rejects %s', (query) => {
    expect(pullQuerySchema.safeParse(query).success).toBe(false);
  });
});
