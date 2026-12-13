import { z } from 'zod';

const isoDateTime = z.string().datetime({ offset: true }).optional();

export const accountSyncSchema = z.object({
  id: z.string().min(1).max(128),
  name: z.string().trim().min(1).max(100),
  type: z.enum(['bank', 'cash', 'savings', 'credit', 'investment']),
  opening_balance_paise: z.number().int().safe(),
  color: z.string().max(16).optional(),
  icon: z.string().max(64).optional(),
  created_at: isoDateTime,
  updated_at: isoDateTime,
});
