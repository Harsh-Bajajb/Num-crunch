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
  {
    version: 3,
    description: 'Cache the signed-in cloud user profile on this device',
    up: async (db) => {
      await db.execAsync(`
        CREATE TABLE IF NOT EXISTS users (
          id TEXT PRIMARY KEY NOT NULL,
          email TEXT NOT NULL UNIQUE,
          display_name TEXT,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          last_login_at TEXT NOT NULL
        );
      `);
    },
  },
  {
    version: 4,
    description: 'Add local change queue and server revision metadata',
    up: async (db) => {
      await db.execAsync(`
        ALTER TABLE accounts ADD COLUMN revision INTEGER NOT NULL DEFAULT 0;
        ALTER TABLE categories ADD COLUMN revision INTEGER NOT NULL DEFAULT 0;
        ALTER TABLE transactions ADD COLUMN revision INTEGER NOT NULL DEFAULT 0;
        CREATE TABLE IF NOT EXISTS sync_outbox (
          change_id INTEGER PRIMARY KEY AUTOINCREMENT,
          entity TEXT NOT NULL CHECK (entity IN ('account', 'category', 'transaction')),
          record_id TEXT NOT NULL,
          operation TEXT NOT NULL CHECK (operation IN ('upsert', 'delete')),
          base_revision INTEGER NOT NULL DEFAULT 0,
          payload TEXT NOT NULL,
          queued_at TEXT NOT NULL,
          UNIQUE (entity, record_id)
        );
        CREATE TABLE IF NOT EXISTS sync_meta (
          key TEXT PRIMARY KEY NOT NULL,
          value TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS sync_conflicts (
          entity TEXT NOT NULL,
          record_id TEXT NOT NULL,
          server_revision INTEGER NOT NULL,
          local_payload TEXT NOT NULL,
          server_payload TEXT NOT NULL,
          created_at TEXT NOT NULL,
          PRIMARY KEY (entity, record_id)
        );
      `);
    },
  },
  {
    version: 5,
    description: 'Add server tombstone fields so deletions sync across devices',
    up: async (db) => {
      await db.execAsync(`
        ALTER TABLE accounts ADD COLUMN deleted_at TEXT;
        ALTER TABLE categories ADD COLUMN deleted_at TEXT;
        ALTER TABLE transactions ADD COLUMN deleted_at TEXT;
      `);
    },
  },
  {
    version: 6,
    description: 'Keep local finance rows available after cloud tombstones arrive',
    up: async (db) => {
      await db.execAsync(`
        CREATE TABLE IF NOT EXISTS sync_tombstones (
          entity TEXT NOT NULL CHECK (entity IN ('account', 'category', 'transaction')),
          record_id TEXT NOT NULL,
          revision INTEGER NOT NULL,
          deleted_at TEXT NOT NULL,
          PRIMARY KEY (entity, record_id)
        );
      `);
    },
  },
  {
    version: 7,
    description: 'Align category update timestamps with the cloud schema',
    up: async (db) => {
      await db.execAsync(`
        ALTER TABLE categories ADD COLUMN updated_at TEXT;
        UPDATE categories SET updated_at = created_at WHERE updated_at IS NULL;
      `);
    },
  },
  {
    version: 8,
    description: 'Enforce finance record invariants in SQLite',
    up: async (db) => {
      await db.execAsync(`
        CREATE TRIGGER validate_account_insert
        BEFORE INSERT ON accounts
        WHEN length(trim(NEW.name)) = 0
          OR length(NEW.name) > 100
          OR NEW.type NOT IN ('bank','cash','savings','credit','investment')
          OR typeof(NEW.opening_balance_paise) <> 'integer'
          OR NEW.opening_balance_paise > 9007199254740991
          OR NEW.opening_balance_paise < -9007199254740991
        BEGIN
          SELECT RAISE(ABORT, 'Invalid account record');
        END;
        CREATE TRIGGER validate_account_update
        BEFORE UPDATE OF name,type,opening_balance_paise ON accounts
        WHEN length(trim(NEW.name)) = 0
          OR length(NEW.name) > 100
          OR NEW.type NOT IN ('bank','cash','savings','credit','investment')
          OR typeof(NEW.opening_balance_paise) <> 'integer'
          OR NEW.opening_balance_paise > 9007199254740991
          OR NEW.opening_balance_paise < -9007199254740991
        BEGIN
          SELECT RAISE(ABORT, 'Invalid account record');
        END;

        CREATE TRIGGER validate_category_insert
        BEFORE INSERT ON categories
        WHEN length(trim(NEW.name)) = 0
          OR length(NEW.name) > 80
          OR NEW.type NOT IN ('income','expense')
          OR NEW.is_system NOT IN (0,1)
        BEGIN
          SELECT RAISE(ABORT, 'Invalid category record');
        END;
        CREATE TRIGGER validate_category_update
        BEFORE UPDATE OF name,type,is_system ON categories
        WHEN length(trim(NEW.name)) = 0
          OR length(NEW.name) > 80
          OR NEW.type NOT IN ('income','expense')
          OR NEW.is_system NOT IN (0,1)
        BEGIN
          SELECT RAISE(ABORT, 'Invalid category record');
        END;

        CREATE TRIGGER validate_transaction_insert
        BEFORE INSERT ON transactions
        WHEN NEW.type NOT IN ('income','expense','transfer')
          OR typeof(NEW.amount_paise) <> 'integer'
          OR NEW.amount_paise <= 0
          OR NEW.amount_paise > 9007199254740991
          OR (NEW.type = 'transfer' AND (NEW.to_account_id IS NULL OR NEW.to_account_id = NEW.account_id))
          OR (NEW.type <> 'transfer' AND NEW.to_account_id IS NOT NULL)
          OR (NEW.expense_purpose IS NOT NULL AND NEW.expense_purpose NOT IN ('myself','others','shared'))
          OR (NEW.expense_purpose = 'shared' AND (NEW.people_count IS NULL OR NEW.people_count < 2))
          OR (NEW.people_count IS NOT NULL AND typeof(NEW.people_count) <> 'integer')
          OR (NEW.expense_purpose IS NOT 'shared' AND NEW.people_count IS NOT NULL)
          OR (NEW.type <> 'expense' AND NEW.expense_purpose IS NOT NULL)
        BEGIN
          SELECT RAISE(ABORT, 'Invalid transaction record');
        END;
        CREATE TRIGGER validate_transaction_update
        BEFORE UPDATE OF type,amount_paise,account_id,to_account_id,category_id,date,expense_purpose,people_count ON transactions
        WHEN NEW.type NOT IN ('income','expense','transfer')
          OR typeof(NEW.amount_paise) <> 'integer'
          OR NEW.amount_paise <= 0
          OR NEW.amount_paise > 9007199254740991
          OR (NEW.type = 'transfer' AND (NEW.to_account_id IS NULL OR NEW.to_account_id = NEW.account_id))
          OR (NEW.type <> 'transfer' AND NEW.to_account_id IS NOT NULL)
          OR (NEW.expense_purpose IS NOT NULL AND NEW.expense_purpose NOT IN ('myself','others','shared'))
          OR (NEW.expense_purpose = 'shared' AND (NEW.people_count IS NULL OR NEW.people_count < 2))
          OR (NEW.people_count IS NOT NULL AND typeof(NEW.people_count) <> 'integer')
          OR (NEW.expense_purpose IS NOT 'shared' AND NEW.people_count IS NOT NULL)
          OR (NEW.type <> 'expense' AND NEW.expense_purpose IS NOT NULL)
        BEGIN
          SELECT RAISE(ABORT, 'Invalid transaction record');
        END;
      `);
    },
  },
];
