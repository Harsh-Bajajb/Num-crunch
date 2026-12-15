import { getDatabase } from '../db';
import { AccountWithBalance, CreateAccountInput, UpdateAccountInput } from '../../types/account';
import { queueCurrentRecord, queueLocalDelete, queueSyncChange } from '../../services/syncQueue';

export class AccountRepository {
  /**
   * Get all accounts with calculated current balance and transaction count.
   * Dynamically aggregates:
   * opening_balance + income - expense - transfers_out + transfers_in.
   */
  static async getAllWithBalances(): Promise<AccountWithBalance[]> {
    const db = await getDatabase();
    const query = `
      SELECT 
        a.id,
        a.name,
        a.type,
        a.opening_balance_paise,
        a.color,
        a.icon,
        a.created_at,
        a.updated_at,
        (
          a.opening_balance_paise 
          + COALESCE((SELECT SUM(amount_paise) FROM transactions WHERE account_id = a.id AND deleted_at IS NULL AND type = 'income'), 0)
          - COALESCE((SELECT SUM(amount_paise) FROM transactions WHERE account_id = a.id AND deleted_at IS NULL AND type = 'expense'), 0)
          - COALESCE((SELECT SUM(amount_paise) FROM transactions WHERE account_id = a.id AND deleted_at IS NULL AND type = 'transfer'), 0)
          + COALESCE((SELECT SUM(amount_paise) FROM transactions WHERE to_account_id = a.id AND deleted_at IS NULL AND type = 'transfer'), 0)
        ) AS current_balance_paise,
        (
          SELECT COUNT(*) FROM transactions WHERE deleted_at IS NULL AND (account_id = a.id OR to_account_id = a.id)
        ) AS transaction_count
      FROM accounts a
      WHERE a.deleted_at IS NULL
      ORDER BY a.name ASC;
    `;
    return await db.getAllAsync<AccountWithBalance>(query);
  }

  static async getById(id: string): Promise<AccountWithBalance | null> {
    const db = await getDatabase();
    const query = `
      SELECT 
        a.id,
        a.name,
        a.type,
        a.opening_balance_paise,
        a.color,
        a.icon,
        a.created_at,
        a.updated_at,
        (
          a.opening_balance_paise 
          + COALESCE((SELECT SUM(amount_paise) FROM transactions WHERE account_id = a.id AND deleted_at IS NULL AND type = 'income'), 0)
          - COALESCE((SELECT SUM(amount_paise) FROM transactions WHERE account_id = a.id AND deleted_at IS NULL AND type = 'expense'), 0)
          - COALESCE((SELECT SUM(amount_paise) FROM transactions WHERE account_id = a.id AND deleted_at IS NULL AND type = 'transfer'), 0)
          + COALESCE((SELECT SUM(amount_paise) FROM transactions WHERE to_account_id = a.id AND deleted_at IS NULL AND type = 'transfer'), 0)
        ) AS current_balance_paise,
        (
          SELECT COUNT(*) FROM transactions WHERE deleted_at IS NULL AND (account_id = a.id OR to_account_id = a.id)
        ) AS transaction_count
      FROM accounts a
      WHERE a.id = ? AND a.deleted_at IS NULL;
    `;
    const result = await db.getFirstAsync<AccountWithBalance>(query, [id]);
    return result || null;
  }

  static async create(input: CreateAccountInput): Promise<AccountWithBalance> {
    const db = await getDatabase();
    const id = `acc_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const now = new Date().toISOString();
    const color = input.color || '#564CE0';
    const icon = input.icon || 'wallet-outline';

    await db.withTransactionAsync(async () => {
      await db.runAsync(
        `INSERT INTO accounts (id, name, type, opening_balance_paise, color, icon, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [id, input.name.trim(), input.type, input.opening_balance_paise, color, icon, now, now]
      );
      await queueCurrentRecord(db, 'account', id);
    });

    const created = await this.getById(id);
    if (!created) {
      throw new Error('Failed to retrieve newly created account.');
    }
    return created;
  }

  static async update(input: UpdateAccountInput): Promise<AccountWithBalance> {
    const db = await getDatabase();
    const now = new Date().toISOString();

    await db.withTransactionAsync(async () => {
      await db.runAsync(
        `UPDATE accounts
         SET name = ?, type = ?, opening_balance_paise = ?, color = COALESCE(?, color), icon = COALESCE(?, icon),
             updated_at = ?
         WHERE id = ?`,
        [input.name.trim(), input.type, input.opening_balance_paise, input.color || null, input.icon || null, now, input.id]
      );
      await queueCurrentRecord(db, 'account', input.id);
    });

    const updated = await this.getById(input.id);
    if (!updated) {
      throw new Error(`Account with id ${input.id} not found.`);
    }
    return updated;
  }

  static async delete(id: string): Promise<boolean> {
    const db = await getDatabase();
    // Check if account has transactions
    const txCount = await db.getFirstAsync<{ count: number }>(
      'SELECT COUNT(*) as count FROM transactions WHERE deleted_at IS NULL AND (account_id = ? OR to_account_id = ?)',
      [id, id]
    );

    if (txCount && txCount.count > 0) {
      throw new Error(`Cannot delete account with ${txCount.count} existing transaction(s). Please delete or reassign them first.`);
    }

    // Ensure at least one account remains
    const totalAccounts = await db.getFirstAsync<{ count: number }>('SELECT COUNT(*) as count FROM accounts WHERE deleted_at IS NULL');
    if (totalAccounts && totalAccounts.count <= 1) {
      throw new Error('You must have at least one active account.');
    }

    const account = await db.getFirstAsync<{ revision: number }>('SELECT revision FROM accounts WHERE id = ?', [id]);
    await db.withTransactionAsync(async () => {
      await queueLocalDelete(db, 'account', id);
      await queueSyncChange(db, 'account', id, 'delete', { id }, account?.revision ?? 0);
      await db.runAsync('UPDATE accounts SET deleted_at = ?, revision = revision + 1 WHERE id = ?', [new Date().toISOString(), id]);
    });
    return true;
  }

  static async getTotalNetWorthPaise(): Promise<number> {
    const accounts = await this.getAllWithBalances();
    return accounts.reduce((acc, curr) => acc + curr.current_balance_paise, 0);
  }

}
