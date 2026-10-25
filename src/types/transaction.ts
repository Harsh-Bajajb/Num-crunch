export type TransactionType = 'income' | 'expense' | 'transfer';
export type ExpensePurpose = 'myself' | 'others' | 'shared';

export interface Transaction {
  id: string;
  type: TransactionType;
  amount_paise: number;
  account_id: string;
  to_account_id: string | null;
  category_id: string | null;
  date: string; // YYYY-MM-DD
  note: string | null;
  expense_purpose: ExpensePurpose | null;
  people_count: number | null;
  created_at: string;
  updated_at: string;
}

export interface TransactionWithDetails extends Transaction {
  account_name: string;
  account_color: string;
  to_account_name?: string | null;
  to_account_color?: string | null;
  category_name?: string | null;
  category_icon?: string | null;
  category_color?: string | null;
}

export interface CreateTransactionInput {
  type: TransactionType;
  amount_paise: number;
  account_id: string;
  to_account_id?: string | null;
  category_id?: string | null;
  date: string;
  note?: string | null;
  expense_purpose?: ExpensePurpose | null;
  people_count?: number | null;
}

export interface UpdateTransactionInput {
  id: string;
  type: TransactionType;
  amount_paise: number;
  account_id: string;
  to_account_id?: string | null;
  category_id?: string | null;
  date: string;
  note?: string | null;
  expense_purpose?: ExpensePurpose | null;
  people_count?: number | null;
}

export interface TransactionFilters {
  startDate?: string; // YYYY-MM-DD
  endDate?: string;   // YYYY-MM-DD
  accountId?: string;
  categoryId?: string;
  type?: TransactionType | 'all';
  searchQuery?: string;
  limit?: number;
  offset?: number;
}
