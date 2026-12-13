import { getDatabase } from '../db';
import {
  CreateTransactionInput,
  TransactionFilters,
  TransactionWithDetails,
  UpdateTransactionInput,
} from '../../types/transaction';
import { CategoryBreakdownItem } from '../../types/report';
import { calculateExpenseSplit } from '../../utils/expenseClassification';
import { queueCurrentRecord, queueLocalDelete, queueSyncChange } from '../../services/syncQueue';

export class TransactionRepository {
  private static baseSelectQuery = `
    SELECT 
      t.id,
      t.type,
      t.amount_paise,
      t.account_id,
      t.to_account_id,
      t.category_id,
      t.date,
      t.note,
      t.expense_purpose,
      t.people_count,
      t.created_at,
      t.updated_at,
      src_acc.name AS account_name,
      src_acc.color AS account_color,
      dest_acc.name AS to_account_name,
      dest_acc.color AS to_account_color,
      c.name AS category_name,
      c.icon AS category_icon,
      c.color AS category_color
    FROM transactions t
    INNER JOIN accounts src_acc ON t.account_id = src_acc.id AND src_acc.deleted_at IS NULL
    LEFT JOIN accounts dest_acc ON t.to_account_id = dest_acc.id AND dest_acc.deleted_at IS NULL
    LEFT JOIN categories c ON t.category_id = c.id AND c.deleted_at IS NULL
  `;

  static async getAllFiltered(filters: TransactionFilters = {}): Promise<TransactionWithDetails[]> {
    const db = await getDatabase();
    const conditions: string[] = ['t.deleted_at IS NULL'];
    const params: (string | number)[] = [];

    if (filters.startDate) {
      conditions.push('t.date >= ?');
      params.push(filters.startDate);
    }
    if (filters.endDate) {
      conditions.push('t.date <= ?');
      params.push(filters.endDate);
    }
    if (filters.accountId) {
      conditions.push('(t.account_id = ? OR t.to_account_id = ?)');
      params.push(filters.accountId, filters.accountId);
    }
    if (filters.categoryId) {
      conditions.push('t.category_id = ?');
      params.push(filters.categoryId);
    }
    if (filters.type && filters.type !== 'all') {
      conditions.push('t.type = ?');
      params.push(filters.type);
    }
    if (filters.searchQuery && filters.searchQuery.trim().length > 0) {
      conditions.push('(t.note LIKE ? OR c.name LIKE ? OR src_acc.name LIKE ?)');
      const pattern = `%${filters.searchQuery.trim()}%`;
      params.push(pattern, pattern, pattern);
    }

    let query = `${this.baseSelectQuery} WHERE ${conditions.join(' AND ')}`;
    query += ' ORDER BY t.date DESC, t.created_at DESC';

    if (filters.limit) {
      query += ' LIMIT ?';
      params.push(filters.limit);
      if (filters.offset) {
        query += ' OFFSET ?';
        params.push(filters.offset);
      }
    }

    return await db.getAllAsync<TransactionWithDetails>(query, params);
  }

  static async getRecent(limit = 10): Promise<TransactionWithDetails[]> {
    return await this.getAllFiltered({ limit });
  }

  static async getById(id: string): Promise<TransactionWithDetails | null> {
    const db = await getDatabase();
    const query = `${this.baseSelectQuery} WHERE t.id = ? AND t.deleted_at IS NULL;`;
    const result = await db.getFirstAsync<TransactionWithDetails>(query, [id]);
    return result || null;
  }

  static async create(input: CreateTransactionInput): Promise<TransactionWithDetails> {
    const db = await getDatabase();

    // Input Validation
    if (input.amount_paise <= 0) {
      throw new Error('Transaction amount must be greater than zero.');
    }
    if (!input.account_id) {
      throw new Error('Please select an account.');
    }
    const expensePurpose = input.type === 'expense' ? (input.expense_purpose || 'myself') : null;
    if (expensePurpose === 'shared' && (!Number.isInteger(input.people_count) || (input.people_count ?? 0) < 2)) {
      throw new Error('A shared expense must include at least two people.');
    }
    if (expensePurpose) calculateExpenseSplit(input.amount_paise, expensePurpose, input.people_count ?? undefined);
    if (input.type === 'transfer') {
      if (!input.to_account_id) {
        throw new Error('Please select a destination account for the transfer.');
      }
      if (input.account_id === input.to_account_id) {
        throw new Error('Source and destination accounts cannot be the same.');
      }
    }

    const id = `tx_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const now = new Date().toISOString();
    const toAccountId = input.type === 'transfer' ? input.to_account_id || null : null;
    const categoryId = input.type === 'transfer' ? (input.category_id || null) : (input.category_id || null);

    // Atomic execution
    await db.withTransactionAsync(async () => {
      await db.runAsync(
        `INSERT INTO transactions (id, type, amount_paise, account_id, to_account_id, category_id, date, note, expense_purpose, people_count, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          id,
          input.type,
          input.amount_paise,
          input.account_id,
          toAccountId,
          categoryId,
          input.date,
          input.note?.trim() || null,
          expensePurpose,
          expensePurpose === 'shared' ? input.people_count ?? null : null,
          now,
          now,
        ]
      );
      await queueCurrentRecord(db, 'transaction', id);
    });

    const created = await this.getById(id);
    if (!created) {
      throw new Error('Failed to retrieve newly recorded transaction.');
    }
    return created;
  }

  static async update(input: UpdateTransactionInput): Promise<TransactionWithDetails> {
    const db = await getDatabase();

    if (input.amount_paise <= 0) {
      throw new Error('Transaction amount must be greater than zero.');
    }
    if (!input.account_id) {
      throw new Error('Please select an account.');
    }
    const expensePurpose = input.type === 'expense' ? (input.expense_purpose || 'myself') : null;
    if (expensePurpose === 'shared' && (!Number.isInteger(input.people_count) || (input.people_count ?? 0) < 2)) {
      throw new Error('A shared expense must include at least two people.');
    }
    if (expensePurpose) calculateExpenseSplit(input.amount_paise, expensePurpose, input.people_count ?? undefined);
    if (input.type === 'transfer') {
      if (!input.to_account_id) {
        throw new Error('Please select a destination account for the transfer.');
      }
      if (input.account_id === input.to_account_id) {
        throw new Error('Source and destination accounts cannot be the same.');
      }
    }

    const now = new Date().toISOString();
    const toAccountId = input.type === 'transfer' ? input.to_account_id || null : null;
    const categoryId = input.category_id || null;

    await db.withTransactionAsync(async () => {
      await db.runAsync(
        `UPDATE transactions
         SET type = ?, amount_paise = ?, account_id = ?, to_account_id = ?, category_id = ?, date = ?, note = ?, expense_purpose = ?, people_count = ?, updated_at = ?
         WHERE id = ?`,
        [
          input.type,
          input.amount_paise,
          input.account_id,
          toAccountId,
          categoryId,
          input.date,
          input.note?.trim() || null,
          expensePurpose,
          expensePurpose === 'shared' ? input.people_count ?? null : null,
          now,
          input.id,
        ]
      );
      await queueCurrentRecord(db, 'transaction', input.id);
    });

    const updated = await this.getById(input.id);
    if (!updated) {
      throw new Error(`Transaction ${input.id} not found.`);
    }
    return updated;
  }

  static async delete(id: string): Promise<boolean> {
    const db = await getDatabase();
    await db.withTransactionAsync(async () => {
      const row = await db.getFirstAsync<{ revision: number }>('SELECT revision FROM transactions WHERE id = ?', [id]);
      await queueLocalDelete(db, 'transaction', id);
      await queueSyncChange(db, 'transaction', id, 'delete', { id }, row?.revision ?? 0);
      await db.runAsync('UPDATE transactions SET deleted_at = ?, revision = revision + 1 WHERE id = ?', [new Date().toISOString(), id]);
    });
    return true;
  }

  /**
   * Cash Flow calculation for a date range.
   * Total income includes ONLY type = 'income'.
   * Total expense includes ONLY type = 'expense'.
   * Transfers are strictly kept separate and never added to income or expense!
   */
  static async getCashFlowSummary(startDate: string, endDate: string): Promise<{
    income_paise: number;
    expense_paise: number;
    net_paise: number;
    transfers_paise: number;
    count: number;
  }> {
    const db = await getDatabase();
    const query = `
      SELECT 
        COALESCE(SUM(CASE WHEN type = 'income' THEN amount_paise ELSE 0 END), 0) AS income_paise,
        COALESCE(SUM(CASE WHEN type = 'expense' THEN amount_paise ELSE 0 END), 0) AS expense_paise,
        COALESCE(SUM(CASE WHEN type = 'transfer' THEN amount_paise ELSE 0 END), 0) AS transfers_paise,
        COUNT(*) AS count
      FROM transactions
      WHERE deleted_at IS NULL AND date >= ? AND date <= ?;
    `;
    const res = await db.getFirstAsync<{
      income_paise: number;
      expense_paise: number;
      transfers_paise: number;
      count: number;
    }>(query, [startDate, endDate]);

    const income = res?.income_paise ?? 0;
    const expense = res?.expense_paise ?? 0;
    return {
      income_paise: income,
      expense_paise: expense,
      net_paise: income - expense,
      transfers_paise: res?.transfers_paise ?? 0,
      count: res?.count ?? 0,
    };
  }

  /**
   * Category spending breakdown for reports.
   */
  static async getCategoryBreakdown(
    startDate: string,
    endDate: string,
    type: 'expense' | 'income' = 'expense'
  ): Promise<CategoryBreakdownItem[]> {
    const db = await getDatabase();
    const query = `
      SELECT 
        COALESCE(c.id, 'uncategorized') AS category_id,
        COALESCE(c.name, 'Uncategorized') AS category_name,
        COALESCE(c.icon, 'folder-outline') AS category_icon,
        COALESCE(c.color, '#64748B') AS category_color,
        SUM(t.amount_paise) AS total_paise,
        COUNT(*) AS transaction_count
      FROM transactions t
      INNER JOIN accounts src_acc ON t.account_id = src_acc.id AND src_acc.deleted_at IS NULL
      LEFT JOIN categories c ON t.category_id = c.id AND c.deleted_at IS NULL
      WHERE t.deleted_at IS NULL AND t.type = ? AND t.date >= ? AND t.date <= ?
      GROUP BY category_id, category_name, category_icon, category_color
      ORDER BY total_paise DESC;
    `;
    const rows = await db.getAllAsync<{
      category_id: string;
      category_name: string;
      category_icon: string;
      category_color: string;
      total_paise: number;
      transaction_count: number;
    }>(query, [type, startDate, endDate]);

    const totalSpent = rows.reduce((acc, curr) => acc + curr.total_paise, 0);

    return rows.map((row) => ({
      ...row,
      percentage: totalSpent > 0 ? Math.round((row.total_paise / totalSpent) * 1000) / 10 : 0,
    }));
  }

  /**
   * Daily breakdown for the last N days (for the dashboard cashflow chart)
   */
  static async getDailyBreakdown(days = 14): Promise<{ date: string; label: string; expense_paise: number; income_paise: number }[]> {
    const db = await getDatabase();
    const now = new Date();
    const result: { date: string; label: string; expense_paise: number; income_paise: number }[] = [];

    for (let i = days - 1; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(d.getDate() - i);
      const year = d.getFullYear();
      const month = (d.getMonth() + 1).toString().padStart(2, '0');
      const day = d.getDate().toString().padStart(2, '0');
      const dateStr = `${year}-${month}-${day}`;
      const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      const label = `${monthNames[d.getMonth()]} ${d.getDate()}`;

      result.push({
        date: dateStr,
        label,
        expense_paise: 0,
        income_paise: 0,
      });
    }

    const startDate = result[0].date;
    const endDate = result[result.length - 1].date;

    const rows = await db.getAllAsync<{ date: string; type: string; total_paise: number }>(
      `SELECT t.date, t.type, SUM(t.amount_paise) as total_paise
       FROM transactions t
       INNER JOIN accounts a ON t.account_id = a.id AND a.deleted_at IS NULL
       WHERE t.deleted_at IS NULL AND t.date >= ? AND t.date <= ? AND (t.type = 'income' OR t.type = 'expense')
       GROUP BY t.date, t.type`,
      [startDate, endDate]
    );

    const map = new Map<string, { income_paise: number; expense_paise: number }>();
    for (const row of rows) {
      if (!map.has(row.date)) {
        map.set(row.date, { income_paise: 0, expense_paise: 0 });
      }
      const entry = map.get(row.date)!;
      if (row.type === 'income') {
        entry.income_paise += row.total_paise;
      } else if (row.type === 'expense') {
        entry.expense_paise += row.total_paise;
      }
    }

    return result.map((item) => {
      const recorded = map.get(item.date);
      return {
        ...item,
        expense_paise: recorded ? recorded.expense_paise : 0,
        income_paise: recorded ? recorded.income_paise : 0,
      };
    });
  }
}
