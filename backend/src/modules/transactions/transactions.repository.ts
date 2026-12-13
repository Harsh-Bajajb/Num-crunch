import type { PoolClient } from 'pg';
import { AccountsRepository, accountReferenceError } from '../accounts/accounts.repository.js';
import { CategoriesRepository, categoryReferenceError } from '../categories/categories.repository.js';

export const TransactionsRepository = {
  async upsertFromSync(client: PoolClient, userId: string, data: Record<string, any>) {
    const accountIds = [data.account_id, data.to_account_id].filter((id): id is string => Boolean(id));
    for (const accountId of accountIds) {
      if (!(await AccountsRepository.isActive(client, userId, accountId))) throw accountReferenceError();
    }
    if (data.category_id && !(await CategoriesRepository.isActive(client, userId, data.category_id))) {
      throw categoryReferenceError();
    }

    const createdAt = data.created_at ? new Date(data.created_at) : new Date();
    const updatedAt = data.updated_at ? new Date(data.updated_at) : new Date();
    await client.query(
      `INSERT INTO transactions (user_id,id,type,amount_paise,account_id,to_account_id,category_id,date,note,
       expense_purpose,people_count,created_at,updated_at,deleted_at,revision)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,NULL,1)
       ON CONFLICT (user_id,id) DO UPDATE SET type=EXCLUDED.type,amount_paise=EXCLUDED.amount_paise,
       account_id=EXCLUDED.account_id,to_account_id=EXCLUDED.to_account_id,category_id=EXCLUDED.category_id,
       date=EXCLUDED.date,note=EXCLUDED.note,expense_purpose=EXCLUDED.expense_purpose,people_count=EXCLUDED.people_count,
       updated_at=EXCLUDED.updated_at,deleted_at=NULL,revision=transactions.revision+1`,
      [userId, data.id, data.type, data.amount_paise, data.account_id, data.to_account_id ?? null,
        data.category_id ?? null, data.date, data.note ?? null, data.expense_purpose ?? null,
        data.expense_purpose === 'shared' ? data.people_count : null, createdAt, updatedAt]
    );
  },

  async softDelete(client: PoolClient, userId: string, id: string, revision: number) {
    await client.query('UPDATE transactions SET deleted_at=now(),updated_at=now(),revision=$3 WHERE user_id=$1 AND id=$2', [userId, id, revision]);
  },
};
