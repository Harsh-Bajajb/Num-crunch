import React, { useState, useCallback, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TextInput,
  TouchableOpacity,
  ScrollView,
  SafeAreaView,
  RefreshControl,
} from 'react-native';
import { useFocusEffect, useNavigation, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { THEME } from '../../constants/theme';
import { AccountRepository } from '../../database/repositories/accountRepository';
import { CategoryRepository } from '../../database/repositories/categoryRepository';
import { TransactionRepository } from '../../database/repositories/transactionRepository';
import { AccountWithBalance } from '../../types/account';
import { Category } from '../../types/category';
import { TransactionType, TransactionWithDetails } from '../../types/transaction';
import { Header } from '../../components/Header';
import { TransactionRow } from '../../components/TransactionRow';
import { getDateRangeFromPreset, PresetDateRange } from '../../utils/date';
import { formatPaise } from '../../utils/currency';

export default function TransactionsScreen() {
  const router = useRouter();
  const navigation = useNavigation<any>();

  const [transactions, setTransactions] = useState<TransactionWithDetails[]>([]);
  const [accounts, setAccounts] = useState<AccountWithBalance[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  // Filters State
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedType, setSelectedType] = useState<TransactionType | 'all'>('all');
  const [selectedAccountId, setSelectedAccountId] = useState<string>('all');
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('all');
  const [selectedDatePreset, setSelectedDatePreset] = useState<PresetDateRange>('this_month');
  const [showFilterDrawer, setShowFilterDrawer] = useState(false);

  const fetchFiltersData = async () => {
    try {
      const [accs, cats] = await Promise.all([
        AccountRepository.getAllWithBalances(),
        CategoryRepository.getAll(),
      ]);
      setAccounts(accs);
      setCategories(cats);
    } catch (e) {
      console.error(e);
    }
  };

  const loadTransactions = async () => {
    setLoading(true);
    try {
      const { startDate, endDate } = getDateRangeFromPreset(selectedDatePreset);

      const items = await TransactionRepository.getAllFiltered({
        startDate: selectedDatePreset === 'all' ? undefined : startDate,
        endDate: selectedDatePreset === 'all' ? undefined : endDate,
        type: selectedType,
        accountId: selectedAccountId === 'all' ? undefined : selectedAccountId,
        categoryId: selectedCategoryId === 'all' ? undefined : selectedCategoryId,
        searchQuery: searchQuery.trim().length > 0 ? searchQuery.trim() : undefined,
      });

      setTransactions(items);
    } catch (e) {
      console.error('Failed to load transactions:', e);
    } finally {
      setLoading(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      fetchFiltersData();
      loadTransactions();
    }, [selectedDatePreset, selectedType, selectedAccountId, selectedCategoryId, searchQuery])
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await loadTransactions();
    setRefreshing(false);
  };

  // Calculate filtered totals
  const totalIncome = transactions
    .filter((t) => t.type === 'income')
    .reduce((sum, t) => sum + t.amount_paise, 0);

  const totalExpense = transactions
    .filter((t) => t.type === 'expense')
    .reduce((sum, t) => sum + t.amount_paise, 0);

  const totalTransfers = transactions
    .filter((t) => t.type === 'transfer')
    .reduce((sum, t) => sum + t.amount_paise, 0);

  return (
    <SafeAreaView style={styles.safeArea}>
      <Header
        title="TRANSACTIONS"
        subtitle="ACTIVITY & LEDGER"
        onMenuPress={() => navigation.openDrawer()}
        rightActionIcon="add"
        rightActionLabel="+ RECORD"
        onRightActionPress={() => router.push('/modal/transaction')}
      />

      <View style={styles.container}>
        {/* Search Bar */}
        <View style={styles.searchContainer}>
          <Ionicons name="search-outline" size={18} color={THEME.colors.textMuted} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search note, category, or account..."
            placeholderTextColor={THEME.colors.textMuted}
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => setSearchQuery('')}>
              <Ionicons name="close-circle" size={16} color={THEME.colors.textMuted} />
            </TouchableOpacity>
          )}
        </View>

        {/* Date Preset Segmented Control */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.dateFilterScroll}>
          {[
            { id: 'this_month', label: 'This Month' },
            { id: 'last_month', label: 'Last Month' },
            { id: 'last_3_months', label: 'Last 3M' },
            { id: 'this_year', label: 'This Year' },
            { id: 'all', label: 'All Time' },
          ].map((item) => {
            const active = selectedDatePreset === item.id;
            return (
              <TouchableOpacity
                key={item.id}
                style={[styles.dateChip, active && styles.dateChipActive]}
                onPress={() => setSelectedDatePreset(item.id as PresetDateRange)}
              >
                <Text style={[styles.dateChipText, active && styles.dateChipTextActive]}>
                  {item.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* Type Filter Tabs */}
        <View style={styles.typeFilterRow}>
          {[
            { id: 'all', label: 'ALL' },
            { id: 'income', label: 'INCOME' },
            { id: 'expense', label: 'EXPENSE' },
            { id: 'transfer', label: 'TRANSFER' },
          ].map((tab) => {
            const active = selectedType === tab.id;
            return (
              <TouchableOpacity
                key={tab.id}
                style={[styles.typeTab, active && styles.typeTabActive]}
                onPress={() => setSelectedType(tab.id as any)}
              >
                <Text style={[styles.typeTabText, active && styles.typeTabTextActive]}>
                  {tab.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Filter Summary Bar */}
        <View style={styles.summaryBar}>
          <Text style={styles.summaryCount}>
            {transactions.length} {transactions.length === 1 ? 'transaction' : 'transactions'}
          </Text>
          <View style={styles.summaryAmounts}>
            {totalIncome > 0 && (
              <Text style={styles.summaryIncome}>+{formatPaise(totalIncome)}</Text>
            )}
            {totalExpense > 0 && (
              <Text style={styles.summaryExpense}>−{formatPaise(totalExpense)}</Text>
            )}
            {totalTransfers > 0 && (
              <Text style={styles.summaryTransfer}>⇄{formatPaise(totalTransfers)}</Text>
            )}
          </View>
        </View>

        {/* Transaction Ledger List */}
        <FlatList
          data={transactions}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => (
            <TransactionRow
              transaction={item}
              onPress={(tx) => router.push(`/modal/transaction-detail?id=${tx.id}`)}
            />
          )}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={THEME.colors.charcoal}
            />
          }
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Ionicons name="document-text-outline" size={32} color={THEME.colors.textMuted} />
              <Text style={styles.emptyTitle}>No matching transactions</Text>
              <Text style={styles.emptySubtitle}>
                Try adjusting your search query, type filters, or date range.
              </Text>
            </View>
          }
          contentContainerStyle={transactions.length === 0 ? styles.emptyListContent : undefined}
        />
      </View>
    </SafeAreaView>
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
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: THEME.colors.surface,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    marginHorizontal: THEME.spacing.lg,
    marginTop: THEME.spacing.md,
    paddingHorizontal: 12,
    height: 44,
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    color: THEME.colors.textPrimary,
  },
  dateFilterScroll: {
    marginHorizontal: THEME.spacing.lg,
    marginTop: 10,
    maxHeight: 36,
  },
  dateChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    backgroundColor: THEME.colors.surfaceSubtle,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    marginRight: 6,
  },
  dateChipActive: {
    backgroundColor: THEME.colors.charcoal,
    borderColor: THEME.colors.charcoal,
  },
  dateChipText: {
    fontSize: 10,
    fontWeight: '700',
    color: THEME.colors.textSecondary,
    letterSpacing: 0.5,
  },
  dateChipTextActive: {
    color: '#FFFFFF',
  },
  typeFilterRow: {
    flexDirection: 'row',
    marginHorizontal: THEME.spacing.lg,
    marginTop: 10,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    backgroundColor: THEME.colors.surface,
  },
  typeTab: {
    flex: 1,
    paddingVertical: 9,
    alignItems: 'center',
  },
  typeTabActive: {
    backgroundColor: THEME.colors.surfaceSubtle,
    borderBottomWidth: 2,
    borderBottomColor: THEME.colors.accent,
  },
  typeTabText: {
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 0.8,
    color: THEME.colors.textMuted,
  },
  typeTabTextActive: {
    color: THEME.colors.textPrimary,
  },
  summaryBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: THEME.spacing.lg,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: THEME.colors.borderLight,
    backgroundColor: THEME.colors.background,
  },
  summaryCount: {
    fontSize: 10,
    fontWeight: '700',
    color: THEME.colors.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  summaryAmounts: {
    flexDirection: 'row',
    gap: 10,
  },
  summaryIncome: {
    fontSize: 11,
    fontWeight: '700',
    color: THEME.colors.income,
    fontVariant: ['tabular-nums'],
  },
  summaryExpense: {
    fontSize: 11,
    fontWeight: '700',
    color: THEME.colors.expense,
    fontVariant: ['tabular-nums'],
  },
  summaryTransfer: {
    fontSize: 11,
    fontWeight: '700',
    color: THEME.colors.transfer,
    fontVariant: ['tabular-nums'],
  },
  emptyListContent: {
    flex: 1,
    justifyContent: 'center',
  },
  emptyContainer: {
    padding: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: {
    fontSize: 14,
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
