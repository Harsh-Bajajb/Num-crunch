import { z } from 'zod';

const isoDateTime = z.string().datetime({ offset: true }).optional();

export const categorySyncSchema = z.object({
  id: z.string().min(1).max(128),
  name: z.string().trim().min(1).max(80),
  type: z.enum(['income', 'expense']),
  icon: z.string().max(64).optional(),
  color: z.string().max(16).optional(),
  is_system: z.union([z.boolean(), z.literal(0), z.literal(1)]),
  created_at: isoDateTime,
  updated_at: isoDateTime,
});
