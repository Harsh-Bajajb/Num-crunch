import { z } from 'zod';
import { accountSyncSchema } from '../accounts/account.schema.js';
import { categorySyncSchema } from '../categories/category.schema.js';
import { transactionSyncSchema } from '../transactions/transaction.schema.js';

const idSchema = z.string().min(1).max(128);

export const pushSchema = z.object({
  changes: z.array(z.object({
    changeId: z.number().int().positive(),
    entity: z.enum(['account', 'category', 'transaction']),
    id: idSchema,
    operation: z.enum(['upsert', 'delete']),
    baseRevision: z.number().int().nonnegative(),
    data: z.unknown().optional(),
  })).min(1).max(100),
});

export function parseEntityData(entity: 'account' | 'category' | 'transaction', value: unknown) {
  if (entity === 'account') return accountSyncSchema.safeParse(value);
  if (entity === 'category') return categorySyncSchema.safeParse(value);
  return transactionSyncSchema.safeParse(value);
}

export const pullQuerySchema = z.object({
  cursor: z.coerce.number().int().nonnegative().default(0),
  limit: z.coerce.number().int().min(1).max(500).default(200),
});
