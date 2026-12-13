import type { PoolClient } from 'pg';
import { ApiError } from '../../shared/errors.js';

export const AccountsRepository = {
  async upsertFromSync(client: PoolClient, userId: string, data: Record<string, any>) {
    const createdAt = data.created_at ? new Date(data.created_at) : new Date();
    const updatedAt = data.updated_at ? new Date(data.updated_at) : new Date();
    await client.query(
      `INSERT INTO accounts (user_id, id, name, type, opening_balance_paise, color, icon, created_at, updated_at, deleted_at, revision)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,NULL,1)
       ON CONFLICT (user_id,id) DO UPDATE SET name=EXCLUDED.name,type=EXCLUDED.type,
       opening_balance_paise=EXCLUDED.opening_balance_paise,color=EXCLUDED.color,icon=EXCLUDED.icon,
       updated_at=EXCLUDED.updated_at,deleted_at=NULL,revision=accounts.revision+1`,
      [userId, data.id, data.name, data.type, data.opening_balance_paise, data.color ?? '#564CE0', data.icon ?? 'wallet-outline', createdAt, updatedAt]
    );
  },

  async softDelete(client: PoolClient, userId: string, id: string, revision: number) {
    await client.query('UPDATE accounts SET deleted_at=now(),updated_at=now(),revision=$3 WHERE user_id=$1 AND id=$2', [userId, id, revision]);
  },

  async isActive(client: PoolClient, userId: string, id: string) {
    const result = await client.query('SELECT 1 FROM accounts WHERE user_id=$1 AND id=$2 AND deleted_at IS NULL', [userId, id]);
    return result.rowCount === 1;
  },
};

export function accountReferenceError(): ApiError {
  return new ApiError(409, 'A linked account was removed. Sync the latest account list and update this transaction.', 'SYNC_ACCOUNT_REMOVED');
}
