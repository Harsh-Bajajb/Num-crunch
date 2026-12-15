import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { THEME } from '../constants/theme';
import { AccountWithBalance } from '../types/account';
import { formatPaise } from '../utils/currency';

interface AccountCardProps {
  account: AccountWithBalance;
  onPress: (account: AccountWithBalance) => void;
}

export function AccountCard({ account, onPress }: AccountCardProps) {
  const isPositive = account.current_balance_paise >= 0;

  return (
    <TouchableOpacity
      style={styles.container}
      onPress={() => onPress(account)}
      activeOpacity={0.7}
    >
      <View style={styles.topRow}>
        <View style={styles.leftInfo}>
          <View style={[styles.colorSquare, { backgroundColor: account.color }]} />
          <View>
            <Text style={styles.name} numberOfLines={1}>
              {account.name}
            </Text>
            <Text style={styles.typeTag}>
              {account.type.toUpperCase()} · {account.transaction_count || 0} TXS
            </Text>
          </View>
        </View>

        <Ionicons name="chevron-forward" size={16} color={THEME.colors.textMuted} />
      </View>

      <View style={styles.bottomRow}>
        <View>
          <Text style={styles.balanceLabel}>CURRENT BALANCE</Text>
          <Text style={[styles.balanceValue, !isPositive && styles.negativeBalance]}>
            {formatPaise(account.current_balance_paise)}
          </Text>
        </View>

        <View style={styles.openingBox}>
          <Text style={styles.openingLabel}>OPENING</Text>
          <Text style={styles.openingValue}>{formatPaise(account.opening_balance_paise)}</Text>
        </View>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: THEME.colors.surface,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    padding: THEME.spacing.lg,
    marginBottom: THEME.spacing.md,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  leftInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  colorSquare: {
    width: 12,
    height: 12,
  },
  name: {
    fontSize: THEME.fontSize.subtitle,
    fontWeight: '700',
    color: THEME.colors.textPrimary,
  },
  typeTag: {
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 0.8,
    color: THEME.colors.textMuted,
    marginTop: 2,
  },
  bottomRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    borderTopWidth: 1,
    borderTopColor: THEME.colors.borderLight,
    paddingTop: 12,
  },
  balanceLabel: {
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 0.9,
    color: THEME.colors.textMuted,
    marginBottom: 3,
  },
  balanceValue: {
    fontSize: 20,
    fontWeight: '700',
    color: THEME.colors.textPrimary,
    fontVariant: ['tabular-nums'],
    letterSpacing: -0.4,
  },
  negativeBalance: {
    color: THEME.colors.expense,
  },
  openingBox: {
    alignItems: 'flex-end',
  },
  openingLabel: {
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 0.8,
    color: THEME.colors.textMuted,
    marginBottom: 3,
  },
  openingValue: {
    fontSize: 12,
    fontWeight: '600',
    color: THEME.colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
});
