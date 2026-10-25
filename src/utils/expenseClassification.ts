import { ExpensePurpose } from '../types/transaction';

export function calculateExpenseSplit(amountPaise: number, purpose: ExpensePurpose, peopleCount?: number) {
  if (!Number.isSafeInteger(amountPaise) || amountPaise < 0) {
    throw new Error('Expense amount must be a non-negative integer number of paise.');
  }
  if (purpose === 'shared') {
    if (!Number.isInteger(peopleCount) || (peopleCount ?? 0) < 2) {
      throw new Error('A shared expense must include at least two people.');
    }
    const personalPaise = Math.floor(amountPaise / peopleCount!);
    return { personalPaise, othersPaise: amountPaise - personalPaise };
  }
  return purpose === 'myself'
    ? { personalPaise: amountPaise, othersPaise: 0 }
    : { personalPaise: 0, othersPaise: amountPaise };
}
