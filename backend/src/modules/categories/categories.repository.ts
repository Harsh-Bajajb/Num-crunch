import type { PoolClient } from 'pg';
import { ApiError } from '../../shared/errors.js';

export const CategoriesRepository = {
  async upsertFromSync(client: PoolClient, userId: string, data: Record<string, any>) {
    const createdAt = data.created_at ? new Date(data.created_at) : new Date();
    const updatedAt = data.updated_at ? new Date(data.updated_at) : new Date();
    await client.query(
      `INSERT INTO categories (user_id,id,name,type,icon,color,is_system,created_at,updated_at,deleted_at,revision)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,NULL,1)
       ON CONFLICT (user_id,id) DO UPDATE SET name=EXCLUDED.name,type=EXCLUDED.type,
       icon=EXCLUDED.icon,color=EXCLUDED.color,is_system=EXCLUDED.is_system,
       updated_at=EXCLUDED.updated_at,deleted_at=NULL,revision=categories.revision+1`,
      [userId, data.id, data.name, data.type, data.icon ?? 'folder-outline', data.color ?? '#64748B', Boolean(data.is_system), createdAt, updatedAt]
    );
  },

  async softDelete(client: PoolClient, userId: string, id: string, revision: number) {
    await client.query('UPDATE categories SET deleted_at=now(),updated_at=now(),revision=$3 WHERE user_id=$1 AND id=$2', [userId, id, revision]);
  },

  async isActive(client: PoolClient, userId: string, id: string) {
    const result = await client.query('SELECT 1 FROM categories WHERE user_id=$1 AND id=$2 AND deleted_at IS NULL', [userId, id]);
    return result.rowCount === 1;
  },
};

export function categoryReferenceError(): ApiError {
  return new ApiError(409, 'A linked category was removed. Update this transaction before syncing it.', 'SYNC_CATEGORY_REMOVED');
}
