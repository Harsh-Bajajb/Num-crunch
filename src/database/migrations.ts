import { SQLiteDatabase } from 'expo-sqlite';
import { DEFAULT_EXPENSE_CATEGORIES, DEFAULT_INCOME_CATEGORIES } from '../constants/categories';

export interface Migration {
  version: number;
  description: string;
  up: (db: SQLiteDatabase) => Promise<void>;
}

export const MIGRATIONS: Migration[] = [
  {
    version: 1,
    description: 'Initial V1 schema: accounts, categories, transactions, settings',
    up: async (db: SQLiteDatabase) => {
      // 1. Accounts table
      await db.execAsync(`
        CREATE TABLE IF NOT EXISTS accounts (
          id TEXT PRIMARY KEY NOT NULL,
          name TEXT NOT NULL,
          type TEXT NOT NULL,
          opening_balance_paise INTEGER NOT NULL DEFAULT 0,
          color TEXT NOT NULL DEFAULT '#564CE0',
          icon TEXT NOT NULL DEFAULT 'wallet-outline',
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_accounts_name ON accounts(name);
      `);

      // 2. Categories table
      await db.execAsync(`
        CREATE TABLE IF NOT EXISTS categories (
          id TEXT PRIMARY KEY NOT NULL,
          name TEXT NOT NULL,
          type TEXT NOT NULL,
          icon TEXT NOT NULL DEFAULT 'folder-outline',
          color TEXT NOT NULL DEFAULT '#64748B',
          is_system INTEGER NOT NULL DEFAULT 0,
          created_at TEXT NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_categories_type ON categories(type);
      `);

      // 3. Transactions table
      await db.execAsync(`
        CREATE TABLE IF NOT EXISTS transactions (
          id TEXT PRIMARY KEY NOT NULL,
          type TEXT NOT NULL,
          amount_paise INTEGER NOT NULL,
          account_id TEXT NOT NULL,
          to_account_id TEXT,
          category_id TEXT,
          date TEXT NOT NULL,
          note TEXT,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE,
          FOREIGN KEY (to_account_id) REFERENCES accounts(id) ON DELETE CASCADE,
          FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE SET NULL
        );
        CREATE INDEX IF NOT EXISTS idx_transactions_date ON transactions(date);
        CREATE INDEX IF NOT EXISTS idx_transactions_account ON transactions(account_id);
        CREATE INDEX IF NOT EXISTS idx_transactions_to_account ON transactions(to_account_id);
        CREATE INDEX IF NOT EXISTS idx_transactions_category ON transactions(category_id);
        CREATE INDEX IF NOT EXISTS idx_transactions_type ON transactions(type);
      `);

      // 4. Key-Value Settings table
      await db.execAsync(`
        CREATE TABLE IF NOT EXISTS settings (
          key TEXT PRIMARY KEY NOT NULL,
          value TEXT NOT NULL
        );
      `);

      // Seed Default Categories if not present
      const now = new Date().toISOString();
      for (const cat of [...DEFAULT_EXPENSE_CATEGORIES, ...DEFAULT_INCOME_CATEGORIES]) {
        await db.runAsync(
          `INSERT OR IGNORE INTO categories (id, name, type, icon, color, is_system, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [cat.id, cat.name, cat.type, cat.icon, cat.color, cat.is_system, now]
        );
      }

      // Seed a starter account if none exists so user has an account right away
      const existingAccounts = await db.getAllAsync<{ count: number }>('SELECT count(*) as count FROM accounts');
      if (!existingAccounts[0] || existingAccounts[0].count === 0) {
        await db.runAsync(
          `INSERT INTO accounts (id, name, type, opening_balance_paise, color, icon, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          ['acc_default_cash', 'Primary Cash', 'cash', 0, '#564CE0', 'cash-outline', now, now]
        );
      }
    },
  },
  {
    version: 2,
    description: 'Add optional expense purpose classification',
    up: async (db) => {
      await db.execAsync(`
        ALTER TABLE transactions ADD COLUMN expense_purpose TEXT;
        ALTER TABLE transactions ADD COLUMN people_count INTEGER;
      `);
    },
  },
];
