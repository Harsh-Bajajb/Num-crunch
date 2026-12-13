import { z } from 'zod';

const idSchema = z.string().min(1).max(128);
const isoDateTime = z.string().datetime({ offset: true }).optional();
const calendarDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((value) => {
  const [year, month, day] = value.split('-').map(Number);
  if (year! < 1) return false;
  const date = new Date(0);
  date.setUTCHours(0, 0, 0, 0);
  date.setUTCFullYear(year!, month! - 1, day!);
  return date.getUTCFullYear() === year && date.getUTCMonth() === month! - 1 && date.getUTCDate() === day;
}, 'Enter a valid calendar date.');

export const transactionSyncSchema = z.object({
  id: idSchema,
  type: z.enum(['income', 'expense', 'transfer']),
  amount_paise: z.number().int().positive().safe(),
  account_id: idSchema,
  to_account_id: idSchema.nullable().optional(),
  category_id: idSchema.nullable().optional(),
  date: calendarDate,
  note: z.string().max(5000).nullable().optional(),
  expense_purpose: z.enum(['myself', 'others', 'shared']).nullable().optional(),
  people_count: z.number().int().min(2).nullable().optional(),
  created_at: isoDateTime,
  updated_at: isoDateTime,
}).refine((row) => row.type !== 'transfer' || (row.to_account_id && row.to_account_id !== row.account_id), {
  message: 'Transfers need two different accounts.',
  path: ['to_account_id'],
}).refine((row) => row.expense_purpose !== 'shared' || (row.people_count && row.people_count >= 2), {
  message: 'Shared expenses need at least two people.',
  path: ['people_count'],
}).refine((row) => row.expense_purpose === 'shared' || row.people_count == null, {
  message: 'People count is only valid for shared expenses.',
  path: ['people_count'],
}).refine((row) => row.type === 'expense' || (row.expense_purpose == null && row.people_count == null), {
  message: 'Expense classification is only valid for expenses.',
  path: ['expense_purpose'],
});
