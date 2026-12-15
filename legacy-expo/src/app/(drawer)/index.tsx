import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
} from 'react-native';
import { useFocusEffect, useNavigation, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { THEME } from '../../constants/theme';
import { AccountRepository } from '../../database/repositories/accountRepository';
import { TransactionRepository } from '../../database/repositories/transactionRepository';
import { AccountWithBalance } from '../../types/account';
import { TransactionWithDetails } from '../../types/transaction';
import { Header } from '../../components/Header';
import { NetWorthCard, SplitSummaryGrid } from '../../components/MetricCard';
import { CashFlowChart } from '../../components/CashFlowChart';
import { TransactionRow } from '../../components/TransactionRow';
import { getDateRangeFromPreset } from '../../utils/date';
import { formatPaise } from '../../utils/currency';

export default function DashboardScreen() {
  const router = useRouter();
  const navigation = useNavigation<any>();

  const [accounts, setAccounts] = useState<AccountWithBalance[]>([]);
  const [recentTransactions, setRecentTransactions] = useState<TransactionWithDetails[]>([]);
  const [totalNetWorth, setTotalNetWorth] = useState(0);
  const [summary, setSummary] = useState({ income_paise: 0, expense_paise: 0, net_paise: 0 });
  const [dailyData, setDailyData] = useState<any[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const loadDashboardData = async () => {
    try {
      const [accs, recent, daily] = await Promise.all([
        AccountRepository.getAllWithBalances(),
        TransactionRepository.getRecent(5),
        TransactionRepository.getDailyBreakdown(14),
      ]);

      const netWorth = accs.reduce((sum, a) => sum + a.current_balance_paise, 0);

      // Monthly cash flow summary
      const { startDate, endDate } = getDateRangeFromPreset('this_month');
      const cashflow = await TransactionRepository.getCashFlowSummary(startDate, endDate);

      setAccounts(accs);
      setRecentTransactions(recent);
      setDailyData(daily);
      setTotalNetWorth(netWorth);
      setSummary(cashflow);
    } catch (e) {
      console.error('Error loading dashboard:', e);
    }
  };

  useFocusEffect(
    useCallback(() => {
      loadDashboardData();
    }, [])
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await loadDashboardData();
    setRefreshing(false);
  };

  return (
    <View style={styles.safeArea}>
      <Header
        title="NUM CRUNCH"
        subtitle="PORTFOLIO & CASH FLOW"
        onMenuPress={() => navigation.openDrawer()}
        rightActionIcon="add"
        rightActionLabel="RECORD"
        onRightActionPress={() => router.push('/modal/transaction')}
      />

      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.contentContainer}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={THEME.colors.charcoal}
          />
        }
      >
        {/* Net Worth Card */}
        <NetWorthCard
          totalNetWorthPaise={totalNetWorth}
          accountsCount={accounts.length}
        />

        {/* Quick Actions (Rectangular, high-contrast, distinctive) */}
        <View style={styles.actionsGrid}>
          <TouchableOpacity
            style={[styles.actionBtn, styles.actionBtnDark]}
            onPress={() => router.push('/modal/transaction?initialType=transfer')}
          >
            <Ionicons name="swap-horizontal" size={16} color="#FFFFFF" />
            <Text style={styles.actionBtnDarkText}>Transfer</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.actionBtn, styles.actionBtnIncome]}
            onPress={() => router.push('/modal/transaction?initialType=income')}
          >
            <Ionicons name="arrow-down-outline" size={16} color={THEME.colors.income} />
            <Text style={styles.actionBtnIncomeText}>+ Income</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.actionBtn, styles.actionBtnExpense]}
            onPress={() => router.push('/modal/transaction?initialType=expense')}
          >
            <Ionicons name="arrow-up-outline" size={16} color={THEME.colors.expense} />
            <Text style={styles.actionBtnExpenseText}>− Expense</Text>
          </TouchableOpacity>
        </View>

        {/* 3-Column Split Month-to-date Cash Flow */}
        <SplitSummaryGrid
          incomePaise={summary.income_paise}
          expensePaise={summary.expense_paise}
          netPaise={summary.net_paise}
        />

        {/* Daily Cash Flow Bar Chart */}
        <CashFlowChart
          data={dailyData}
          totalExpensePaise={summary.expense_paise}
          periodLabel="this month"
        />

        {/* Accounts Overview Section */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionEyebrow}>ACCOUNTS ({accounts.length})</Text>
          <TouchableOpacity onPress={() => router.push('/accounts')}>
            <Text style={styles.sectionLink}>Manage</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.accountsGrid}>
          {accounts.map((acc, index) => {
            return (
              <TouchableOpacity
                key={acc.id}
                style={[
                  styles.accountTile,
                  index % 2 === 0 ? styles.accountTileLeft : styles.accountTileRight,
                ]}
                onPress={() => router.push('/accounts')}
                activeOpacity={0.7}
              >
                <View style={styles.accTileTop}>
                  <View style={[styles.accTileDot, { backgroundColor: acc.color }]} />
                  <Text style={styles.accTileName} numberOfLines={1}>
                    {acc.name}
                  </Text>
                </View>
                <Text style={styles.accTileBalance}>
                  {formatPaise(acc.current_balance_paise)}
                </Text>
                <Text style={styles.accTileType}>{acc.type.toUpperCase()}</Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Recent Activity Section */}
        <View style={[styles.sectionHeader, { marginTop: THEME.spacing.lg }]}>
          <Text style={styles.sectionEyebrow}>RECENT TRANSACTIONS</Text>
          <TouchableOpacity onPress={() => router.push('/transactions')}>
            <Text style={styles.sectionLink}>View All</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.transactionsContainer}>
          {recentTransactions.length > 0 ? (
            recentTransactions.map((tx) => (
              <TransactionRow
                key={tx.id}
                transaction={tx}
                onPress={(item) => router.push(`/modal/transaction-detail?id=${item.id}`)}
              />
            ))
          ) : (
            <View style={styles.emptyContainer}>
              <Ionicons name="receipt-outline" size={28} color={THEME.colors.textMuted} />
              <Text style={styles.emptyTitle}>No transactions recorded yet</Text>
              <Text style={styles.emptySubtitle}>
                Tap the &quot;+ RECORD&quot; button above to log your first income or expense.
              </Text>
            </View>
          )}
        </View>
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
  actionsGrid: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: THEME.spacing.md,
  },
  actionBtn: {
    flex: 1,
    height: 46,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderWidth: 1,
  },
  actionBtnDark: {
    backgroundColor: THEME.colors.charcoal,
    borderColor: THEME.colors.charcoal,
  },
  actionBtnDarkText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#FFFFFF',
    letterSpacing: 0.6,
  },
  actionBtnIncome: {
    backgroundColor: THEME.colors.incomeBg,
    borderColor: THEME.colors.incomeBorder,
  },
  actionBtnIncomeText: {
    fontSize: 11,
    fontWeight: '700',
    color: THEME.colors.income,
    letterSpacing: 0.6,
  },
  actionBtnExpense: {
    backgroundColor: THEME.colors.surface,
    borderColor: THEME.colors.border,
  },
  actionBtnExpenseText: {
    fontSize: 11,
    fontWeight: '700',
    color: THEME.colors.expense,
    letterSpacing: 0.6,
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
  sectionLink: {
    fontSize: 11,
    fontWeight: '700',
    color: THEME.colors.accent,
  },
  accountsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    borderWidth: 1,
    borderColor: THEME.colors.border,
    backgroundColor: THEME.colors.surface,
    marginBottom: THEME.spacing.md,
  },
  accountTile: {
    width: '50%',
    padding: 12,
  },
  accountTileLeft: {
    borderRightWidth: 1,
    borderRightColor: THEME.colors.borderLight,
  },
  accountTileRight: {},
  accTileTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 4,
  },
  accTileDot: {
    width: 8,
    height: 8,
  },
  accTileName: {
    fontSize: 11,
    fontWeight: '600',
    color: THEME.colors.textSecondary,
    flex: 1,
  },
  accTileBalance: {
    fontSize: 16,
    fontWeight: '700',
    color: THEME.colors.textPrimary,
    fontVariant: ['tabular-nums'],
    letterSpacing: -0.3,
  },
  accTileType: {
    fontSize: 8,
    fontWeight: '700',
    color: THEME.colors.textMuted,
    letterSpacing: 0.6,
    marginTop: 2,
  },
  transactionsContainer: {
    borderWidth: 1,
    borderColor: THEME.colors.border,
    backgroundColor: THEME.colors.surface,
  },
  emptyContainer: {
    padding: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: THEME.colors.textPrimary,
    marginTop: 10,
    marginBottom: 4,
  },
  emptySubtitle: {
    fontSize: 11,
    color: THEME.colors.textMuted,
    textAlign: 'center',
    maxWidth: 240,
  },
});
