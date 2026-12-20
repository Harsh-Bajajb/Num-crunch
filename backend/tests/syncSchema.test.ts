import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { accountSyncSchema } from '../src/modules/accounts/account.schema.js';
import { categorySyncSchema } from '../src/modules/categories/category.schema.js';
import { transactionSyncSchema } from '../src/modules/transactions/transaction.schema.js';
import { serverRecordMatches } from '../src/modules/sync/sync.protocol.js';
import { pullQuerySchema, pushSchema } from '../src/modules/sync/sync.schema.js';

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
    assert.equal(accountSyncSchema.safeParse(account).success, true);
    assert.equal(accountSyncSchema.safeParse({ ...account, opening_balance_paise: -100 }).success, true);
  });

  const invalidAccounts: Array<[unknown, string]> = [
    [{ ...account, name: '   ' }, 'blank account name'],
    [{ ...account, type: 'unknown' }, 'unsupported account type'],
    [{ ...account, opening_balance_paise: 1.5 }, 'fractional account balance'],
    [{ ...account, opening_balance_paise: Number.MAX_SAFE_INTEGER + 1 }, 'unsafe account balance'],
    [{ ...account, id: 'x'.repeat(129) }, 'oversized account id'],
  ];
  for (const [data, label] of invalidAccounts) {
    it(`rejects invalid account: ${label}`, () => {
      assert.equal(accountSyncSchema.safeParse(data).success, false);
    });
  }

  it('accepts categories with optional update timestamps', () => {
    assert.equal(categorySyncSchema.safeParse(category).success, true);
    assert.equal(categorySyncSchema.safeParse({ ...category, updated_at: '2026-01-02T00:00:00Z' }).success, true);
  });

  const invalidCategories: Array<[unknown, string]> = [
    [{ ...category, name: '' }, 'blank category name'],
    [{ ...category, type: 'transfer' }, 'invalid category type'],
    [{ ...category, is_system: 2 }, 'invalid system flag'],
    [{ ...category, updated_at: 'yesterday' }, 'invalid update timestamp'],
  ];
  for (const [data, label] of invalidCategories) {
    it(`rejects invalid category: ${label}`, () => {
      assert.equal(categorySyncSchema.safeParse(data).success, false);
    });
  }

  it('accepts income and expense transactions with positive safe integer amounts', () => {
    assert.equal(transactionSyncSchema.safeParse(transaction).success, true);
    assert.equal(transactionSyncSchema.safeParse({ ...transaction, type: 'income', amount_paise: Number.MAX_SAFE_INTEGER }).success, true);
    assert.equal(transactionSyncSchema.safeParse({ ...transaction, date: '2024-02-29' }).success, true);
  });

  const invalidTransactions: Array<[unknown, string]> = [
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
  ];
  for (const [data, label] of invalidTransactions) {
    it(`rejects invalid transaction: ${label}`, () => {
      assert.equal(transactionSyncSchema.safeParse(data).success, false);
    });
  }
});

describe('server conflict idempotency', () => {
  it('treats an identical retry as applied even when the revision has moved', () => {
    const row = { id: 'a1', name: 'Cash', type: 'cash', opening_balance_paise: '0', color: '#564CE0', icon: 'wallet-outline' };
    assert.equal(serverRecordMatches('account', { ...row, opening_balance_paise: 0 }, row), true);
  });

  it('does not treat a deleted row as an idempotent upsert', () => {
    const row = { id: 'a1', name: 'Cash', type: 'cash', opening_balance_paise: 0, deleted_at: '2026-01-02T00:00:00Z' };
    assert.equal(serverRecordMatches('account', row, row), false);
  });

  const conflictCases: Array<['account' | 'category' | 'transaction', Record<string, unknown>, Record<string, unknown>]> = [
    ['account', { id: 'a1', name: 'Cash', type: 'cash', opening_balance_paise: 0, color: '#fff', icon: 'wallet' }, { id: 'a1', name: 'Cash', type: 'cash', opening_balance_paise: 0, color: '#000', icon: 'wallet' }],
    ['category', { id: 'c1', name: 'Food', type: 'expense', icon: 'food', color: '#fff', is_system: 1 }, { id: 'c1', name: 'Food', type: 'expense', icon: 'food', color: '#fff', is_system: 0 }],
    ['transaction', { id: 't1', type: 'expense', amount_paise: 10, account_id: 'a1', category_id: 'c1', date: '2026-01-01' }, { id: 't1', type: 'expense', amount_paise: 10, account_id: 'a2', category_id: 'c1', date: '2026-01-01' }],
  ];
  for (const [entity, incoming, current] of conflictCases) {
    it(`reports a conflict when relevant ${entity} fields differ`, () => {
      assert.equal(serverRecordMatches(entity, incoming, current), false);
    });
  }

  it('normalizes null and missing optional fields for transaction equality', () => {
    const incoming = { id: 't1', type: 'expense', amount_paise: 10, account_id: 'a1', date: '2026-01-01' };
    const current = { ...incoming, category_id: null, note: null, to_account_id: null };
    assert.equal(serverRecordMatches('transaction', incoming, current), true);
  });
});

describe('sync request envelopes', () => {
  const change = { changeId: 1, entity: 'transaction', id: 't1', operation: 'delete', baseRevision: 0 };

  it('accepts a valid delete and enforces the maximum batch size', () => {
    assert.equal(pushSchema.safeParse({ changes: [change] }).success, true);
    assert.equal(
      pushSchema.safeParse({ changes: Array.from({ length: 100 }, (_, index) => ({ ...change, changeId: index + 1 })) }).success,
      true,
    );
  });

  const invalidPushCases: Array<[unknown, string]> = [
    [{ changes: [] }, 'empty push'],
    [{ changes: Array.from({ length: 101 }, (_, index) => ({ ...change, changeId: index + 1 })) }, 'oversized batch'],
    [{ changes: [{ ...change, changeId: 0 }] }, 'non-positive change id'],
    [{ changes: [{ ...change, entity: 'user' }] }, 'unsupported entity'],
    [{ changes: [{ ...change, operation: 'merge' }] }, 'unsupported operation'],
    [{ changes: [{ ...change, baseRevision: -1 }] }, 'negative base revision'],
  ];
  for (const [data, label] of invalidPushCases) {
    it(`rejects ${label}`, () => {
      assert.equal(pushSchema.safeParse(data).success, false);
    });
  }

  it('defaults pull pagination and accepts its inclusive limit boundaries', () => {
    assert.deepEqual(pullQuerySchema.parse({}), { cursor: 0, limit: 200 });
    assert.deepEqual(pullQuerySchema.parse({ cursor: '0', limit: '1' }), { cursor: 0, limit: 1 });
    assert.deepEqual(pullQuerySchema.parse({ cursor: '5', limit: '500' }), { cursor: 5, limit: 500 });
  });

  const invalidPullCases: Array<[unknown, string]> = [
    [{ cursor: '-1' }, 'negative cursor'],
    [{ cursor: '1.5' }, 'fractional cursor'],
    [{ limit: '0' }, 'zero limit'],
    [{ limit: '501' }, 'oversized limit'],
  ];
  for (const [query, label] of invalidPullCases) {
    it(`rejects ${label}`, () => {
      assert.equal(pullQuerySchema.safeParse(query).success, false);
    });
  }
});
