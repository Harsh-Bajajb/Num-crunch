import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { THEME } from '../constants/theme';
import { TransactionWithDetails } from '../types/transaction';
import { formatPaise } from '../utils/currency';
import { formatDisplayDate } from '../utils/date';

interface TransactionRowProps {
  transaction: TransactionWithDetails;
  onPress: (transaction: TransactionWithDetails) => void;
}

export function TransactionRow({ transaction, onPress }: TransactionRowProps) {
  const isIncome = transaction.type === 'income';
  const isTransfer = transaction.type === 'transfer';

  // Mark & color theme
  let badgeBg: string = THEME.colors.surfaceSubtle;
  let badgeColor: string = THEME.colors.textPrimary;
  let markIcon: keyof typeof Ionicons.glyphMap = 'cart-outline';

  if (isIncome) {
    badgeBg = THEME.colors.incomeBg;
    badgeColor = THEME.colors.income;
    markIcon = (transaction.category_icon as any) || 'trending-up-outline';
  } else if (isTransfer) {
    badgeBg = THEME.colors.transferBg;
    badgeColor = THEME.colors.transfer;
    markIcon = 'swap-horizontal-outline';
  } else {
    badgeBg = transaction.category_color ? `${transaction.category_color}18` : THEME.colors.surfaceSubtle;
    badgeColor = transaction.category_color || THEME.colors.charcoal;
    markIcon = (transaction.category_icon as any) || 'folder-outline';
  }

  const title = transaction.note || (isTransfer ? `Transfer to ${transaction.to_account_name || 'Account'}` : transaction.category_name || 'Transaction');
  
  let metaInfo = `${formatDisplayDate(transaction.date)} · ${transaction.account_name}`;
  if (isTransfer && transaction.to_account_name) {
    metaInfo = `${formatDisplayDate(transaction.date)} · ${transaction.account_name} → ${transaction.to_account_name}`;
  } else if (transaction.category_name) {
    metaInfo = `${transaction.category_name} · ${transaction.account_name} · ${formatDisplayDate(transaction.date)}`;
  }

  const amountColor = isIncome
    ? THEME.colors.income
    : isTransfer
    ? THEME.colors.transfer
    : THEME.colors.textPrimary;

  const prefix = isIncome ? '+' : isTransfer ? '⇄ ' : '−';

  return (
    <TouchableOpacity
      style={styles.container}
      onPress={() => onPress(transaction)}
      activeOpacity={0.7}
    >
      {/* Icon Badge */}
      <View style={[styles.badge, { backgroundColor: badgeBg }]}>
        <Ionicons name={markIcon} size={18} color={badgeColor} />
      </View>

      {/* Main Info */}
      <View style={styles.textContainer}>
        <Text style={styles.title} numberOfLines={1}>
          {title}
        </Text>
        <Text style={styles.meta} numberOfLines={1}>
          {metaInfo}
        </Text>
      </View>

      {/* Amount Display */}
      <View style={styles.amountContainer}>
        <Text style={[styles.amountText, { color: amountColor }]}>
          {prefix}{formatPaise(transaction.amount_paise, { includeSymbol: true })}
        </Text>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 13,
    paddingHorizontal: THEME.spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: THEME.colors.borderLight,
    backgroundColor: THEME.colors.surface,
  },
  badge: {
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  textContainer: {
    flex: 1,
    paddingRight: 8,
  },
  title: {
    fontSize: THEME.fontSize.body,
    fontWeight: '600',
    color: THEME.colors.textPrimary,
    marginBottom: 3,
  },
  meta: {
    fontSize: THEME.fontSize.caption,
    color: THEME.colors.textMuted,
  },
  amountContainer: {
    alignItems: 'flex-end',
  },
  amountText: {
    fontSize: THEME.fontSize.body,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
});
