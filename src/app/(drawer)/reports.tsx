import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { useFocusEffect, useNavigation } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { THEME } from '../../constants/theme';
import { TransactionRepository } from '../../database/repositories/transactionRepository';
import { FinancialReportData } from '../../types/report';
import { Header } from '../../components/Header';
import { getDateRangeFromPreset, PresetDateRange } from '../../utils/date';
import { formatPaise } from '../../utils/currency';
import { PdfService } from '../../services/pdfService';
import { StorageService } from '../../services/storageService';

export default function ReportsScreen() {
  const navigation = useNavigation<any>();

  const [datePreset, setDatePreset] = useState<PresetDateRange>('this_month');
  const [reportData, setReportData] = useState<FinancialReportData | null>(null);
  const [loading, setLoading] = useState(false);
  const [generatingPdf, setGeneratingPdf] = useState(false);
  const [feedbackMessage, setFeedbackMessage] = useState('');

  const loadReport = useCallback(async () => {
    setLoading(true);
    setFeedbackMessage('');
    try {
      const { startDate, endDate } = getDateRangeFromPreset(datePreset);

      const [summary, expBreakdown, incBreakdown, txs] = await Promise.all([
        TransactionRepository.getCashFlowSummary(startDate, endDate),
        TransactionRepository.getCategoryBreakdown(startDate, endDate, 'expense'),
        TransactionRepository.getCategoryBreakdown(startDate, endDate, 'income'),
        TransactionRepository.getAllFiltered({ startDate, endDate }),
      ]);

      const savingsRate =
        summary.income_paise > 0
          ? Math.round((Math.max(summary.net_paise, 0) / summary.income_paise) * 100)
          : 0;

      const data: FinancialReportData = {
        startDate,
        endDate,
        total_income_paise: summary.income_paise,
        total_expense_paise: summary.expense_paise,
        net_savings_paise: summary.net_paise,
        savings_rate_percentage: savingsRate,
        total_transfer_paise: summary.transfers_paise,
        total_transactions_count: summary.count,
        category_breakdown: expBreakdown,
        income_category_breakdown: incBreakdown,
        transactions: txs,
      };

      setReportData(data);
    } catch (e: any) {
      console.error(e);
      Alert.alert('Error', e.message);
    } finally {
      setLoading(false);
    }
  }, [datePreset]);

  useFocusEffect(
    useCallback(() => {
      loadReport();
    }, [loadReport])
  );

  const handleGeneratePdf = async () => {
    if (!reportData) return;
    setGeneratingPdf(true);
    setFeedbackMessage('');
    try {
      const result = await PdfService.generateReportPdf(reportData);
      if (result.success) {
        setFeedbackMessage(result.message);
        Alert.alert(
          'PDF Report Generated',
          `${result.message}\n\nWould you like to share or open the PDF?`,
          [
            { text: 'Done', style: 'cancel' },
            {
              text: 'Share / Open',
              onPress: () => StorageService.shareFile(result.localUri, 'application/pdf'),
            },
          ]
        );
      } else {
        Alert.alert('PDF Export Error', result.message);
      }
    } catch (err: any) {
      Alert.alert('PDF Generation Failed', err.message);
    } finally {
      setGeneratingPdf(false);
    }
  };

  const income = reportData?.total_income_paise || 0;
  const expense = reportData?.total_expense_paise || 0;
  const totalFlow = income + expense;
  const incomePercent = totalFlow > 0 ? (income / totalFlow) * 100 : 50;
  const expensePercent = totalFlow > 0 ? (expense / totalFlow) * 100 : 50;

  return (
    <View style={styles.safeArea}>
      <Header
        title="REPORTS"
        subtitle="ANALYTICS & STATEMENTS"
        onMenuPress={() => navigation.openDrawer()}
        rightActionIcon="document-text-outline"
        rightActionLabel="PDF"
        onRightActionPress={handleGeneratePdf}
      />

      <ScrollView style={styles.container} contentContainerStyle={styles.contentContainer}>
        {/* Date Presets Control */}
        <View style={styles.presetsRow}>
          {[
            { id: 'this_month', label: 'This Month' },
            { id: 'last_month', label: 'Last Month' },
            { id: 'last_3_months', label: 'Last 3M' },
            { id: 'this_year', label: 'This Year' },
          ].map((item) => {
            const active = datePreset === item.id;
            return (
              <TouchableOpacity
                key={item.id}
                style={[styles.presetBtn, active && styles.presetBtnActive]}
                onPress={() => setDatePreset(item.id as PresetDateRange)}
              >
                <Text style={[styles.presetBtnText, active && styles.presetBtnTextActive]}>
                  {item.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {loading ? (
          <View style={styles.loadingBox}>
            <ActivityIndicator size="small" color={THEME.colors.accent} />
          </View>
        ) : reportData ? (
          <>
            {/* Feedback alert message */}
            {feedbackMessage ? (
              <View style={styles.feedbackBanner}>
                <Ionicons name="checkmark-circle" size={16} color={THEME.colors.income} />
                <Text style={styles.feedbackText}>{feedbackMessage}</Text>
              </View>
            ) : null}

            {/* Statement Header Card */}
            <View style={styles.periodBanner}>
              <View style={styles.periodRow}>
                <View>
                  <Text style={styles.bannerEyebrow}>FINANCIAL STATEMENT</Text>
                  <Text style={styles.dateRangeText}>
                    {reportData.startDate} — {reportData.endDate}
                  </Text>
                </View>
                <TouchableOpacity
                  style={styles.exportPdfBtn}
                  onPress={handleGeneratePdf}
                  disabled={generatingPdf}
                >
                  {generatingPdf ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <>
                      <Ionicons name="arrow-down" size={14} color="#FFFFFF" />
                      <Text style={styles.exportPdfText}>EXPORT PDF</Text>
                    </>
                  )}
                </TouchableOpacity>
              </View>
            </View>

            {/* KPI Summary Grid */}
            <View style={styles.kpiGrid}>
              <View style={styles.kpiTile}>
                <Text style={styles.kpiLabel}>TOTAL INCOME</Text>
                <Text style={[styles.kpiValue, { color: THEME.colors.income }]}>
                  {formatPaise(reportData.total_income_paise)}
                </Text>
              </View>

              <View style={[styles.kpiTile, styles.borderLeft]}>
                <Text style={styles.kpiLabel}>TOTAL EXPENSES</Text>
                <Text style={[styles.kpiValue, { color: THEME.colors.expense }]}>
                  {formatPaise(reportData.total_expense_paise)}
                </Text>
              </View>
            </View>

            <View style={[styles.kpiGrid, { marginTop: -1 }]}>
              <View style={styles.kpiTile}>
                <Text style={styles.kpiLabel}>NET SAVINGS</Text>
                <Text
                  style={[
                    styles.kpiValue,
                    {
                      color:
                        reportData.net_savings_paise >= 0
                          ? THEME.colors.income
                          : THEME.colors.expense,
                    },
                  ]}
                >
                  {formatPaise(reportData.net_savings_paise, { showSign: true })}
                </Text>
              </View>

              <View style={[styles.kpiTile, styles.borderLeft]}>
                <Text style={styles.kpiLabel}>SAVINGS RATE</Text>
                <Text style={[styles.kpiValue, { color: THEME.colors.accent }]}>
                  {reportData.savings_rate_percentage}%
                </Text>
              </View>
            </View>

            {/* Income vs Expenses Progress Bar */}
            <View style={styles.comparisonCard}>
              <View style={styles.comparisonHeader}>
                <Text style={styles.comparisonLabel}>INCOME VS EXPENSE RATIO</Text>
                <Text style={styles.comparisonMeta}>
                  {Math.round(incomePercent)}% In / {Math.round(expensePercent)}% Out
                </Text>
              </View>
              <View style={styles.ratioBarTrack}>
                <View
                  style={[styles.ratioBarFillIncome, { width: `${incomePercent}%` }]}
                />
                <View
                  style={[styles.ratioBarFillExpense, { width: `${expensePercent}%` }]}
                />
              </View>
            </View>

            {/* Expense Category Breakdown */}
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionEyebrow}>EXPENSE BREAKDOWN</Text>
              <Text style={styles.sectionCount}>
                {reportData.category_breakdown.length} Categories
              </Text>
            </View>

            <View style={styles.breakdownCard}>
              {reportData.category_breakdown.length > 0 ? (
                reportData.category_breakdown.map((item, index) => (
                  <View
                    key={item.category_id}
                    style={[
                      styles.breakdownRow,
                      index === reportData.category_breakdown.length - 1 && styles.lastRow,
                    ]}
                  >
                    <View style={styles.catLeft}>
                      <View style={[styles.catColorBox, { backgroundColor: item.category_color }]} />
                      <View style={{ flex: 1 }}>
                        <Text style={styles.catNameText}>{item.category_name}</Text>
                        <Text style={styles.catCountText}>
                          {item.transaction_count} {item.transaction_count === 1 ? 'transaction' : 'transactions'}
                        </Text>
                      </View>
                    </View>

                    <View style={styles.catRight}>
                      <Text style={styles.catAmountText}>{formatPaise(item.total_paise)}</Text>
                      <Text style={styles.catShareText}>{item.percentage}%</Text>
                    </View>
                  </View>
                ))
              ) : (
                <View style={styles.emptyCard}>
                  <Text style={styles.emptyCardText}>No expenses recorded for this period.</Text>
                </View>
              )}
            </View>

            {/* Transaction Details Count */}
            <View style={[styles.sectionHeader, { marginTop: THEME.spacing.lg }]}>
              <Text style={styles.sectionEyebrow}>PERIOD TRANSACTIONS</Text>
              <Text style={styles.sectionCount}>
                {reportData.transactions.length} Total
              </Text>
            </View>

            <View style={styles.summaryFooterBox}>
              <Text style={styles.footerNote}>
                Generating a PDF exports this complete financial ledger with itemized breakdown to
                Documents/PersonalFinanceTracker/Reports/.
              </Text>
            </View>
          </>
        ) : null}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: THEME.colors.background,
  },
  container: {
    flex: 1,
  },
  contentContainer: {
    padding: THEME.spacing.lg,
    paddingBottom: 40,
  },
  presetsRow: {
    flexDirection: 'row',
    borderWidth: 1,
    borderColor: THEME.colors.border,
    backgroundColor: THEME.colors.surface,
    marginBottom: THEME.spacing.md,
  },
  presetBtn: {
    flex: 1,
    paddingVertical: 10,
    alignItems: 'center',
  },
  presetBtnActive: {
    backgroundColor: THEME.colors.charcoal,
  },
  presetBtnText: {
    fontSize: 10,
    fontWeight: '700',
    color: THEME.colors.textSecondary,
    letterSpacing: 0.6,
  },
  presetBtnTextActive: {
    color: '#FFFFFF',
  },
  loadingBox: {
    padding: 60,
    alignItems: 'center',
    justifyContent: 'center',
  },
  feedbackBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: THEME.colors.incomeBg,
    borderColor: THEME.colors.incomeBorder,
    borderWidth: 1,
    padding: 10,
    marginBottom: THEME.spacing.md,
  },
  feedbackText: {
    fontSize: 11,
    color: THEME.colors.income,
    fontWeight: '600',
    flex: 1,
  },
  periodBanner: {
    backgroundColor: THEME.colors.surface,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    padding: THEME.spacing.lg,
    marginBottom: THEME.spacing.md,
  },
  periodRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  bannerEyebrow: {
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 1.1,
    color: THEME.colors.textMuted,
    textTransform: 'uppercase',
  },
  dateRangeText: {
    fontSize: 13,
    fontWeight: '700',
    color: THEME.colors.textPrimary,
    fontVariant: ['tabular-nums'],
    marginTop: 2,
  },
  exportPdfBtn: {
    backgroundColor: THEME.colors.accent,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  exportPdfText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: 0.8,
  },
  kpiGrid: {
    flexDirection: 'row',
    backgroundColor: THEME.colors.surface,
    borderWidth: 1,
    borderColor: THEME.colors.border,
  },
  kpiTile: {
    flex: 1,
    padding: 14,
  },
  borderLeft: {
    borderLeftWidth: 1,
    borderLeftColor: THEME.colors.border,
  },
  kpiLabel: {
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 1,
    color: THEME.colors.textMuted,
    marginBottom: 4,
  },
  kpiValue: {
    fontSize: 17,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
    letterSpacing: -0.4,
  },
  comparisonCard: {
    backgroundColor: THEME.colors.surface,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    padding: 14,
    marginVertical: THEME.spacing.md,
  },
  comparisonHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  comparisonLabel: {
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 0.9,
    color: THEME.colors.textMuted,
    textTransform: 'uppercase',
  },
  comparisonMeta: {
    fontSize: 10,
    fontWeight: '700',
    color: THEME.colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  ratioBarTrack: {
    height: 8,
    flexDirection: 'row',
    backgroundColor: THEME.colors.surfaceSubtle,
    overflow: 'hidden',
  },
  ratioBarFillIncome: {
    backgroundColor: THEME.colors.income,
    height: '100%',
  },
  ratioBarFillExpense: {
    backgroundColor: THEME.colors.expense,
    height: '100%',
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  sectionEyebrow: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.1,
    color: THEME.colors.textMuted,
    textTransform: 'uppercase',
  },
  sectionCount: {
    fontSize: 10,
    fontWeight: '600',
    color: THEME.colors.textSecondary,
  },
  breakdownCard: {
    backgroundColor: THEME.colors.surface,
    borderWidth: 1,
    borderColor: THEME.colors.border,
  },
  breakdownRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 11,
    paddingHorizontal: 14,
    borderBottomWidth: 1,
    borderBottomColor: THEME.colors.borderLight,
  },
  lastRow: {
    borderBottomWidth: 0,
  },
  catLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  catColorBox: {
    width: 8,
    height: 8,
  },
  catNameText: {
    fontSize: 12,
    fontWeight: '600',
    color: THEME.colors.textPrimary,
  },
  catCountText: {
    fontSize: 10,
    color: THEME.colors.textMuted,
  },
  catRight: {
    alignItems: 'flex-end',
  },
  catAmountText: {
    fontSize: 13,
    fontWeight: '700',
    color: THEME.colors.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  catShareText: {
    fontSize: 10,
    fontWeight: '600',
    color: THEME.colors.textMuted,
  },
  emptyCard: {
    padding: 24,
    alignItems: 'center',
  },
  emptyCardText: {
    fontSize: 12,
    color: THEME.colors.textMuted,
  },
  summaryFooterBox: {
    backgroundColor: THEME.colors.surfaceSubtle,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    padding: 12,
  },
  footerNote: {
    fontSize: 11,
    color: THEME.colors.textSecondary,
    lineHeight: 16,
  },
});
