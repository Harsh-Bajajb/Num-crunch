export type AccountType = 'bank' | 'cash' | 'savings' | 'credit' | 'investment';

export interface Account {
  id: string;
  name: string;
  type: AccountType;
  opening_balance_paise: number;
  color: string;
  icon: string;
  created_at: string;
  updated_at: string;
}

export interface AccountWithBalance extends Account {
  current_balance_paise: number;
  transaction_count?: number;
}

export interface CreateAccountInput {
  name: string;
  type: AccountType;
  opening_balance_paise: number;
  color?: string;
  icon?: string;
}

export interface UpdateAccountInput {
  id: string;
  name: string;
  type: AccountType;
  opening_balance_paise: number;
  color?: string;
  icon?: string;
}
