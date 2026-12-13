BEGIN;

CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY,
  email VARCHAR(254) NOT NULL UNIQUE,
  display_name VARCHAR(80) NOT NULL,
  password_hash TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  disabled_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS auth_sessions (
  id UUID PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  refresh_token_hash CHAR(64) NOT NULL UNIQUE,
  expires_at TIMESTAMPTZ NOT NULL,
  revoked_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS auth_sessions_user_active_idx ON auth_sessions(user_id, expires_at) WHERE revoked_at IS NULL;

CREATE TABLE IF NOT EXISTS accounts (
  id VARCHAR(128) NOT NULL,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name VARCHAR(100) NOT NULL,
  type VARCHAR(20) NOT NULL CHECK (type IN ('bank', 'cash', 'savings', 'credit', 'investment')),
  opening_balance_paise BIGINT NOT NULL DEFAULT 0,
  color VARCHAR(16) NOT NULL DEFAULT '#564CE0',
  icon VARCHAR(64) NOT NULL DEFAULT 'wallet-outline',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at TIMESTAMPTZ,
  revision BIGINT NOT NULL DEFAULT 1,
  PRIMARY KEY (user_id, id)
);

CREATE TABLE IF NOT EXISTS categories (
  id VARCHAR(128) NOT NULL,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name VARCHAR(80) NOT NULL,
  type VARCHAR(12) NOT NULL CHECK (type IN ('income', 'expense')),
  icon VARCHAR(64) NOT NULL DEFAULT 'folder-outline',
  color VARCHAR(16) NOT NULL DEFAULT '#64748B',
  is_system BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at TIMESTAMPTZ,
  revision BIGINT NOT NULL DEFAULT 1,
  PRIMARY KEY (user_id, id)
);

CREATE TABLE IF NOT EXISTS transactions (
  id VARCHAR(128) NOT NULL,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type VARCHAR(12) NOT NULL CHECK (type IN ('income', 'expense', 'transfer')),
  amount_paise BIGINT NOT NULL CHECK (amount_paise > 0),
  account_id VARCHAR(128) NOT NULL,
  to_account_id VARCHAR(128),
  category_id VARCHAR(128),
  date DATE NOT NULL,
  note TEXT,
  expense_purpose VARCHAR(12) CHECK (expense_purpose IN ('myself', 'others', 'shared')),
  people_count INTEGER CHECK (people_count IS NULL OR people_count >= 2),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at TIMESTAMPTZ,
  revision BIGINT NOT NULL DEFAULT 1,
  PRIMARY KEY (user_id, id),
  FOREIGN KEY (user_id, account_id) REFERENCES accounts(user_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (user_id, to_account_id) REFERENCES accounts(user_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (user_id, category_id) REFERENCES categories(user_id, id) ON DELETE RESTRICT,
  CHECK ((type = 'transfer' AND to_account_id IS NOT NULL AND to_account_id <> account_id)
      OR (type <> 'transfer' AND to_account_id IS NULL)),
  CHECK ((expense_purpose = 'shared' AND people_count IS NOT NULL)
      OR (expense_purpose IS DISTINCT FROM 'shared' AND people_count IS NULL))
);
CREATE INDEX IF NOT EXISTS transactions_user_date_idx ON transactions(user_id, date DESC, updated_at DESC);
CREATE INDEX IF NOT EXISTS transactions_user_account_idx ON transactions(user_id, account_id, date DESC);
CREATE INDEX IF NOT EXISTS transactions_user_to_account_idx ON transactions(user_id, to_account_id, date DESC);

CREATE TABLE IF NOT EXISTS sync_changes (
  cursor BIGSERIAL PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  entity VARCHAR(16) NOT NULL CHECK (entity IN ('account', 'category', 'transaction')),
  record_id VARCHAR(128) NOT NULL,
  operation VARCHAR(8) NOT NULL CHECK (operation IN ('upsert', 'delete')),
  revision BIGINT NOT NULL,
  payload JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS sync_changes_user_cursor_idx ON sync_changes(user_id, cursor);

CREATE TABLE IF NOT EXISTS schema_migrations (
  version INTEGER PRIMARY KEY,
  applied_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
INSERT INTO schema_migrations(version) VALUES (1) ON CONFLICT DO NOTHING;

COMMIT;
