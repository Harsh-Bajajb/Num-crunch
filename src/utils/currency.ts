/**
 * Utility functions for monetary operations using integer paise.
 * 1 Rupee = 100 Paise.
 * Storing currency as integer paise prevents floating-point inaccuracy.
 */

export const CURRENCY_SYMBOL = '₹';

/**
 * Format paise into a formatted currency string (e.g., 1248060 -> "₹12,480.60")
 */
export function formatPaise(
  paise: number,
  options?: {
    showSign?: boolean;
    includeSymbol?: boolean;
    forceIncomeSign?: boolean;
  }
): string {
  const { showSign = false, includeSymbol = true, forceIncomeSign = false } = options || {};
  const isNegative = paise < 0;
  const absPaise = Math.abs(Math.round(paise));
  const rupees = Math.floor(absPaise / 100);
  const remainderPaise = absPaise % 100;

  // Indian Number Format (e.g. 12,34,567.89 or standard 12,345.67)
  const rupeesStr = rupees.toLocaleString('en-IN');
  const paiseStr = remainderPaise.toString().padStart(2, '0');
  const formattedNumber = `${rupeesStr}.${paiseStr}`;

  const symbol = includeSymbol ? CURRENCY_SYMBOL : '';
  let sign = '';

  if (isNegative) {
    sign = '−';
  } else if (showSign && paise > 0) {
    sign = '+';
  } else if (forceIncomeSign) {
    sign = '+';
  }

  return `${sign}${symbol}${formattedNumber}`;
}

/**
 * Convert user string input (e.g., "1250.50" or "500") to integer paise.
 * Safely parses and rounds to eliminate any IEEE 754 precision drift.
 */
export function rupeesToPaise(input: string | number): number {
  if (typeof input === 'number') {
    if (isNaN(input) || !isFinite(input)) return 0;
    return Math.round(input * 100);
  }

  if (!input) return 0;
  const sanitized = input.trim().replace(/,/g, '');
  const parsed = parseFloat(sanitized);
  if (isNaN(parsed) || !isFinite(parsed)) return 0;
  return Math.round(parsed * 100);
}

/**
 * Convert integer paise to decimal rupees string (e.g., 125050 -> "1250.50")
 * Useful for form inputs.
 */
export function paiseToRupeesString(paise: number): string {
  if (paise === 0) return '0.00';
  const abs = Math.abs(paise);
  const rupees = Math.floor(abs / 100);
  const cents = abs % 100;
  const result = `${rupees}.${cents.toString().padStart(2, '0')}`;
  return paise < 0 ? `-${result}` : result;
}

/**
 * Check if a user input string represents a valid, positive money amount.
 */
export function isValidMoneyInput(value: string): boolean {
  if (!value || !value.trim()) return false;
  const clean = value.trim().replace(/,/g, '');
  // Matches positive integers or decimals with up to 2 decimal places
  const regex = /^\d+(\.\d{1,2})?$/;
  if (!regex.test(clean)) return false;
  const num = parseFloat(clean);
  return num > 0 && num < 1000000000; // sensible maximum
}
