import * as Print from 'expo-print';
import { FinancialReportData } from '../types/report';
import { formatPaise } from '../utils/currency';
import { formatDisplayDate } from '../utils/date';
import { StorageService } from './storageService';

export class PdfService {
  /**
   * Generates a clean, distinctive financial statement PDF using expo-print
   */
  static async generateReportPdf(data: FinancialReportData): Promise<{
    success: boolean;
    filePath: string;
    safSaved: boolean;
    localUri: string;
    message: string;
  }> {
    const html = this.buildReportHtml(data);

    // Generate PDF using expo-print
    const { uri, base64 } = await Print.printToFileAsync({
      html,
      base64: true,
    });

    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const filename = `Financial_Statement_${data.startDate}_to_${data.endDate}_${timestamp.substring(0, 10)}.pdf`;

    const exportResult = await StorageService.exportFile({
      filename,
      mimeType: 'application/pdf',
      subfolder: 'Reports',
      base64Data: base64,
      sourceFileUri: uri,
    });

    return {
      ...exportResult,
      localUri: exportResult.localTargetUri || uri,
    };
  }

  private static buildReportHtml(data: FinancialReportData): string {
    const formattedIncome = formatPaise(data.total_income_paise);
    const formattedExpense = formatPaise(data.total_expense_paise);
    const formattedNet = formatPaise(data.net_savings_paise, { showSign: true });
    const formattedTransfers = formatPaise(data.total_transfer_paise);

    const expenseCategoryRows = data.category_breakdown.map((cat) => `
      <tr>
        <td style="padding: 9px 12px; font-weight: 600; color: #171918;">
          <span style="display:inline-block; width: 8px; height: 8px; background-color: ${cat.category_color}; margin-right: 8px; border-radius: 1px;"></span>
          ${cat.category_name}
        </td>
        <td style="padding: 9px 12px; text-align: center; color: #64748B;">${cat.transaction_count}</td>
        <td style="padding: 9px 12px; text-align: right; font-weight: 600; font-variant-numeric: tabular-nums;">
          ${formatPaise(cat.total_paise)}
        </td>
        <td style="padding: 9px 12px; text-align: right; color: #475569; font-variant-numeric: tabular-nums;">
          ${cat.percentage}%
        </td>
      </tr>
    `).join('');

    const transactionRows = data.transactions.map((tx) => {
      const isIncome = tx.type === 'income';
      const isTransfer = tx.type === 'transfer';
      const color = isIncome ? '#156542' : isTransfer ? '#475569' : '#B53333';
      const prefix = isIncome ? '+' : isTransfer ? '⇄' : '−';
      const desc = tx.note || (isTransfer ? `Transfer to ${tx.to_account_name || 'Account'}` : tx.category_name || 'General');

      return `
        <tr style="border-bottom: 1px solid #EDEDE9;">
          <td style="padding: 8px 12px; color: #64748B; font-size: 11px;">${formatDisplayDate(tx.date)}</td>
          <td style="padding: 8px 12px; font-weight: 500; color: #171918;">${desc}</td>
          <td style="padding: 8px 12px; color: #475569; font-size: 11px;">
            <span style="background: #F1F3F0; padding: 2px 6px; font-weight: 600; border-radius: 2px;">
              ${tx.account_name}${isTransfer && tx.to_account_name ? ` → ${tx.to_account_name}` : ''}
            </span>
          </td>
          <td style="padding: 8px 12px; color: #475569; font-size: 11px;">${tx.category_name || (isTransfer ? 'Transfer' : 'Uncategorized')}</td>
          <td style="padding: 8px 12px; text-align: right; font-weight: 700; color: ${color}; font-variant-numeric: tabular-nums;">
            ${prefix}${formatPaise(tx.amount_paise, { includeSymbol: true })}
          </td>
        </tr>
      `;
    }).join('');

    return `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8" />
        <title>Financial Statement</title>
        <style>
          @page {
            margin: 24mm 16mm 20mm 16mm;
            size: A4 portrait;
          }
          body {
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
            color: #171918;
            background: #FFFFFF;
            margin: 0;
            padding: 0;
            font-size: 12px;
            line-height: 1.45;
          }
          .header-box {
            border-bottom: 2px solid #171918;
            padding-bottom: 14px;
            margin-bottom: 22px;
            display: flex;
            justify-content: space-between;
            align-items: flex-end;
          }
          .title {
            font-size: 22px;
            font-weight: 800;
            letter-spacing: -0.03em;
            color: #171918;
            margin: 0;
          }
          .subtitle {
            font-size: 10px;
            font-weight: 700;
            text-transform: uppercase;
            letter-spacing: 0.1em;
            color: #564CE0;
            margin-bottom: 4px;
          }
          .period-tag {
            font-size: 11px;
            font-weight: 600;
            color: #64748B;
          }
          .kpi-grid {
            display: grid;
            grid-template-columns: repeat(4, 1fr);
            gap: 12px;
            margin-bottom: 24px;
          }
          .kpi-card {
            border: 1px solid #E2E5E0;
            background: #F9FAF8;
            padding: 12px;
          }
          .kpi-label {
            font-size: 9px;
            text-transform: uppercase;
            font-weight: 700;
            letter-spacing: 0.08em;
            color: #717670;
            margin-bottom: 6px;
          }
          .kpi-val {
            font-size: 16px;
            font-weight: 800;
            font-variant-numeric: tabular-nums;
            margin: 0;
          }
          .section-title {
            font-size: 13px;
            font-weight: 700;
            text-transform: uppercase;
            letter-spacing: 0.06em;
            color: #171918;
            margin-top: 24px;
            margin-bottom: 10px;
            border-bottom: 1px solid #E2E5E0;
            padding-bottom: 6px;
          }
          table {
            width: 100%;
            border-collapse: collapse;
            font-size: 11px;
          }
          th {
            background: #F2F4F0;
            text-align: left;
            padding: 8px 12px;
            font-size: 9px;
            text-transform: uppercase;
            letter-spacing: 0.07em;
            color: #525751;
            font-weight: 700;
            border-top: 1px solid #E2E5E0;
            border-bottom: 1px solid #E2E5E0;
          }
          .footer-note {
            margin-top: 32px;
            border-top: 1px solid #E2E5E0;
            padding-top: 12px;
            font-size: 9px;
            color: #949992;
            display: flex;
            justify-content: space-between;
          }
        </style>
      </head>
      <body>
        <div class="header-box">
          <div>
            <div class="subtitle">Personal Finance Tracker</div>
            <h1 class="title">Financial Statement</h1>
          </div>
          <div style="text-align: right;">
            <div class="period-tag">Period: ${data.startDate} to ${data.endDate}</div>
            <div style="font-size: 9px; color: #949992; margin-top: 3px;">Generated on ${new Date().toLocaleDateString()}</div>
          </div>
        </div>

        <!-- KPI SUMMARY GRID -->
        <div class="kpi-grid">
          <div class="kpi-card">
            <div class="kpi-label">Total Income</div>
            <div class="kpi-val" style="color: #156542;">${formattedIncome}</div>
          </div>
          <div class="kpi-card">
            <div class="kpi-label">Total Expenses</div>
            <div class="kpi-val" style="color: #B53333;">${formattedExpense}</div>
          </div>
          <div class="kpi-card">
            <div class="kpi-label">Net Savings</div>
            <div class="kpi-val" style="color: ${data.net_savings_paise >= 0 ? '#156542' : '#B53333'};">${formattedNet}</div>
          </div>
          <div class="kpi-card">
            <div class="kpi-label">Savings Rate</div>
            <div class="kpi-val" style="color: #564CE0;">${data.savings_rate_percentage}%</div>
          </div>
        </div>

        <!-- CATEGORY BREAKDOWN -->
        <div class="section-title">Expense Category Breakdown</div>
        ${
          data.category_breakdown.length > 0
            ? `
          <table>
            <thead>
              <tr>
                <th>Category</th>
                <th style="text-align: center;">Transactions</th>
                <th style="text-align: right;">Amount</th>
                <th style="text-align: right;">Share</th>
              </tr>
            </thead>
            <tbody>
              ${expenseCategoryRows}
            </tbody>
          </table>
          `
            : '<p style="color: #8C928B; font-size: 11px;">No expense transactions recorded for this period.</p>'
        }

        <!-- DETAILED TRANSACTION LEDGER -->
        <div class="section-title" style="margin-top: 28px;">Transaction Register (${data.transactions.length})</div>
        ${
          data.transactions.length > 0
            ? `
          <table>
            <thead>
              <tr>
                <th>Date</th>
                <th>Description</th>
                <th>Account</th>
                <th>Category</th>
                <th style="text-align: right;">Amount</th>
              </tr>
            </thead>
            <tbody>
              ${transactionRows}
            </tbody>
          </table>
          `
            : '<p style="color: #8C928B; font-size: 11px;">No transactions recorded for this period.</p>'
        }

        <div class="footer-note">
          <span>Personal Finance Tracker — Android-first offline local storage</span>
          <span>Confidential & Personal</span>
        </div>
      </body>
      </html>
    `;
  }
}
