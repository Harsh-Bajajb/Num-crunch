import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  SafeAreaView,
  RefreshControl,
  Alert,
} from 'react-native';
import { useFocusEffect, useNavigation, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { THEME } from '../../constants/theme';
import { AccountRepository } from '../../database/repositories/accountRepository';
import { AccountWithBalance } from '../../types/account';
import { Header } from '../../components/Header';
import { AccountCard } from '../../components/AccountCard';
import { formatPaise } from '../../utils/currency';

export default function AccountsScreen() {
  const router = useRouter();
  const navigation = useNavigation<any>();

  const [accounts, setAccounts] = useState<AccountWithBalance[]>([]);
  const [totalNetWorth, setTotalNetWorth] = useState(0);
  const [refreshing, setRefreshing] = useState(false);

  const loadAccounts = async () => {
    try {
      const items = await AccountRepository.getAllWithBalances();
      const netWorth = items.reduce((sum, a) => sum + a.current_balance_paise, 0);
      setAccounts(items);
      setTotalNetWorth(netWorth);
    } catch (e) {
      console.error('Failed to load accounts:', e);
    }
  };

  useFocusEffect(
    useCallback(() => {
      loadAccounts();
    }, [])
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await loadAccounts();
    setRefreshing(false);
  };

  const handleAccountOptions = (acc: AccountWithBalance) => {
    Alert.alert(
      acc.name,
      `Current Balance: ${formatPaise(acc.current_balance_paise)}\nOpening Balance: ${formatPaise(acc.opening_balance_paise)}\nTotal Transactions: ${acc.transaction_count || 0}`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Edit Account',
          onPress: () => router.push(`/modal/account?id=${acc.id}`),
        },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => confirmDelete(acc),
        },
      ]
    );
  };

  const confirmDelete = async (acc: AccountWithBalance) => {
    try {
      await AccountRepository.delete(acc.id);
      loadAccounts();
    } catch (err: any) {
      Alert.alert('Cannot Delete', err.message);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <Header
        title="ACCOUNTS"
        subtitle="PORTFOLIO & ASSETS"
        onMenuPress={() => navigation.openDrawer()}
        rightActionIcon="add"
        rightActionLabel="+ ACCOUNT"
        onRightActionPress={() => router.push('/modal/account')}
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
        {/* Total Portfolio Card */}
        <View style={styles.portfolioBanner}>
          <Text style={styles.bannerEyebrow}>COMBINED PORTFOLIO</Text>
          <Text style={styles.bannerAmount}>{formatPaise(totalNetWorth)}</Text>
          <Text style={styles.bannerSub}>
            Across {accounts.length} active {accounts.length === 1 ? 'account' : 'accounts'}
          </Text>
        </View>

        {/* Section Header */}
        <View style={styles.listHeader}>
          <Text style={styles.listEyebrow}>ALL ACCOUNTS</Text>
          <TouchableOpacity onPress={() => router.push('/modal/account')}>
            <Text style={styles.addLink}>+ Add New</Text>
          </TouchableOpacity>
        </View>

        {/* Account Cards */}
        {accounts.map((acc) => (
          <AccountCard key={acc.id} account={acc} onPress={handleAccountOptions} />
        ))}
      </ScrollView>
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
  contentContainer: {
    padding: THEME.spacing.lg,
    paddingBottom: 40,
  },
  portfolioBanner: {
    backgroundColor: THEME.colors.surface,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    padding: THEME.spacing.xl,
    marginBottom: THEME.spacing.lg,
  },
  bannerEyebrow: {
    fontSize: THEME.fontSize.eyebrow,
    fontWeight: '700',
    letterSpacing: 1.1,
    color: THEME.colors.textMuted,
    textTransform: 'uppercase',
  },
  bannerAmount: {
    fontSize: 30,
    fontWeight: '700',
    color: THEME.colors.textPrimary,
    fontVariant: ['tabular-nums'],
    letterSpacing: -0.6,
    marginVertical: 6,
  },
  bannerSub: {
    fontSize: 11,
    color: THEME.colors.textSecondary,
  },
  listHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  listEyebrow: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.1,
    color: THEME.colors.textMuted,
    textTransform: 'uppercase',
  },
  addLink: {
    fontSize: 11,
    fontWeight: '700',
    color: THEME.colors.accent,
  },
});
