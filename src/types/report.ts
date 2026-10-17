import { TransactionWithDetails } from './transaction';

export interface CategoryBreakdownItem {
  category_id: string;
  category_name: string;
  category_icon: string;
  category_color: string;
  total_paise: number;
  percentage: number;
  transaction_count: number;
}

export interface CashFlowPeriodSummary {
  periodLabel: string; // e.g. "Oct 01" or "Week 1"
  income_paise: number;
  expense_paise: number;
  net_paise: number;
}

export interface FinancialReportData {
  startDate: string;
  endDate: string;
  total_income_paise: number;
  total_expense_paise: number;
  net_savings_paise: number;
  savings_rate_percentage: number;
  total_transfer_paise: number;
  total_transactions_count: number;
  category_breakdown: CategoryBreakdownItem[];
  income_category_breakdown: CategoryBreakdownItem[];
  transactions: TransactionWithDetails[];
}
