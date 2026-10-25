import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Alert, ActivityIndicator, Platform, StatusBar } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { THEME } from '../../constants/theme';
import { TransactionRepository } from '../../database/repositories/transactionRepository';
import { TransactionWithDetails } from '../../types/transaction';
import { formatPaise } from '../../utils/currency';
import { formatDisplayDate } from '../../utils/date';

export default function TransactionDetailModal() {
  const router = useRouter();
  const params = useLocalSearchParams<{ id: string }>();

  const insets = useSafeAreaInsets();
  const topInset = Math.max(insets.top, Platform.OS === 'android' ? (StatusBar.currentHeight || 28) : 0);

  const [transaction, setTransaction] = useState<TransactionWithDetails | null>(null);
  const [loading, setLoading] = useState(Boolean(params.id));
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    let active = true;
    if (params.id) {
      TransactionRepository.getById(params.id)
        .then((tx) => {
          if (!active) return;
          setTransaction(tx);
          setLoading(false);
        })
        .catch((e: any) => {
          if (!active) return;
          Alert.alert('Error', e.message);
          setLoading(false);
        });
    }
    return () => {
      active = false;
    };
  }, [params.id]);

  const handleEdit = () => {
    if (!transaction) return;
    router.replace(`/modal/transaction?id=${transaction.id}`);
  };

  const handleDelete = () => {
    if (!transaction) return;
    Alert.alert(
      'Delete Transaction',
      'Are you sure you want to permanently delete this transaction? This will recalculate your account balances.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            setDeleting(true);
            try {
              await TransactionRepository.delete(transaction.id);
              router.back();
            } catch (err: any) {
              Alert.alert('Error', err.message || 'Failed to delete transaction.');
              setDeleting(false);
            }
          },
        },
      ]
    );
  };

  if (loading) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="small" color={THEME.colors.accent} />
      </View>
    );
  }

  if (!transaction) {
    return (
      <View style={styles.centerContainer}>
        <Text style={styles.notFoundText}>Transaction not found.</Text>
        <TouchableOpacity style={styles.closeBtn} onPress={() => router.back()}>
          <Text style={styles.closeBtnText}>Go Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const isIncome = transaction.type === 'income';
  const isTransfer = transaction.type === 'transfer';
  const amountColor = isIncome
    ? THEME.colors.income
    : isTransfer
    ? THEME.colors.transfer
    : THEME.colors.textPrimary;

  const prefix = isIncome ? '+' : isTransfer ? '⇄ ' : '−';

  return (
    <View style={styles.container}>
      {/* Top Header */}
      <View style={[styles.topBar, { paddingTop: topInset, height: 56 + topInset }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.navBtn}>
          <Ionicons name="close" size={22} color={THEME.colors.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>TRANSACTION DETAILS</Text>
        <View style={styles.placeholderBtn} />
      </View>

      <View style={styles.content}>
        {/* Main Amount Card */}
        <View style={styles.amountCard}>
          <View
            style={[
              styles.typeBadge,
              isIncome
                ? { backgroundColor: THEME.colors.incomeBg }
                : isTransfer
                ? { backgroundColor: THEME.colors.transferBg }
                : { backgroundColor: THEME.colors.surfaceSubtle },
            ]}
          >
            <Text
              style={[
                styles.typeBadgeText,
                {
                  color: isIncome
                    ? THEME.colors.income
                    : isTransfer
                    ? THEME.colors.transfer
                    : THEME.colors.textPrimary,
                },
              ]}
            >
              {transaction.type.toUpperCase()}
            </Text>
          </View>

          <Text style={[styles.amountText, { color: amountColor }]}>
            {prefix}{formatPaise(transaction.amount_paise, { includeSymbol: true })}
          </Text>

          <Text style={styles.dateText}>{formatDisplayDate(transaction.date)}</Text>
        </View>

        {/* Detailed Fields */}
        <View style={styles.detailsCard}>
          {/* Note / Description */}
          <View style={styles.row}>
            <Text style={styles.rowLabel}>NOTE</Text>
            <Text style={styles.rowValue}>{transaction.note || 'None'}</Text>
          </View>

          {/* Account */}
          <View style={[styles.row, styles.borderTop]}>
            <Text style={styles.rowLabel}>{isTransfer ? 'FROM ACCOUNT' : 'ACCOUNT'}</Text>
            <View style={styles.accountValRow}>
              <View style={[styles.accDot, { backgroundColor: transaction.account_color }]} />
              <Text style={styles.rowValue}>{transaction.account_name}</Text>
            </View>
          </View>

          {/* Destination Account if Transfer */}
          {isTransfer && transaction.to_account_name && (
            <View style={[styles.row, styles.borderTop]}>
              <Text style={styles.rowLabel}>TO ACCOUNT</Text>
              <View style={styles.accountValRow}>
                <View style={[styles.accDot, { backgroundColor: transaction.to_account_color || '#564CE0' }]} />
                <Text style={styles.rowValue}>{transaction.to_account_name}</Text>
              </View>
            </View>
          )}

          {/* Category */}
          {!isTransfer && (
            <View style={[styles.row, styles.borderTop]}>
              <Text style={styles.rowLabel}>CATEGORY</Text>
              <View style={styles.categoryValRow}>
                {transaction.category_icon && (
                  <Ionicons
                    name={(transaction.category_icon as any) || 'folder-outline'}
                    size={16}
                    color={transaction.category_color || THEME.colors.textPrimary}
                    style={{ marginRight: 6 }}
                  />
                )}
                <Text style={styles.rowValue}>{transaction.category_name || 'Uncategorized'}</Text>
              </View>
            </View>
          )}

          {/* Date exact */}
          <View style={[styles.row, styles.borderTop]}>
            <Text style={styles.rowLabel}>DATE RECORDED</Text>
            <Text style={styles.rowValue}>{transaction.date}</Text>
          </View>
        </View>

        {/* Action Buttons */}
        <View style={styles.actionButtonsRow}>
          <TouchableOpacity
            style={[styles.actionBtn, styles.deleteBtn]}
            onPress={handleDelete}
            disabled={deleting}
          >
            <Ionicons name="trash-outline" size={16} color={THEME.colors.expense} />
            <Text style={styles.deleteBtnText}>{deleting ? 'DELETING...' : 'DELETE'}</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.actionBtn, styles.editBtn]}
            onPress={handleEdit}
          >
            <Ionicons name="create-outline" size={16} color="#FFFFFF" />
            <Text style={styles.editBtnText}>EDIT</Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: THEME.colors.background,
  },
  centerContainer: {
    flex: 1,
    backgroundColor: THEME.colors.background,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  notFoundText: {
    fontSize: 14,
    color: THEME.colors.textSecondary,
    marginBottom: 16,
  },
  closeBtn: {
    backgroundColor: THEME.colors.charcoal,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  closeBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 12,
  },
  topBar: {
    height: 56,
    backgroundColor: THEME.colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: THEME.colors.border,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: THEME.spacing.lg,
  },
  navBtn: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  placeholderBtn: {
    width: 36,
  },
  headerTitle: {
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 1,
    color: THEME.colors.textPrimary,
  },
  content: {
    padding: THEME.spacing.lg,
  },
  amountCard: {
    backgroundColor: THEME.colors.surface,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    padding: THEME.spacing.xl,
    alignItems: 'center',
    marginBottom: THEME.spacing.lg,
  },
  typeBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    marginBottom: 10,
  },
  typeBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  amountText: {
    fontSize: 34,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
    letterSpacing: -0.8,
    marginBottom: 6,
  },
  dateText: {
    fontSize: 12,
    color: THEME.colors.textMuted,
    fontWeight: '600',
  },
  detailsCard: {
    backgroundColor: THEME.colors.surface,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    marginBottom: THEME.spacing.xl,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: THEME.spacing.lg,
  },
  borderTop: {
    borderTopWidth: 1,
    borderTopColor: THEME.colors.borderLight,
  },
  rowLabel: {
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 1,
    color: THEME.colors.textMuted,
    textTransform: 'uppercase',
  },
  rowValue: {
    fontSize: 13,
    fontWeight: '600',
    color: THEME.colors.textPrimary,
  },
  accountValRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  accDot: {
    width: 8,
    height: 8,
  },
  categoryValRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  actionButtonsRow: {
    flexDirection: 'row',
    gap: 12,
  },
  actionBtn: {
    flex: 1,
    height: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  deleteBtn: {
    backgroundColor: THEME.colors.surface,
    borderWidth: 1,
    borderColor: THEME.colors.expenseBorder,
  },
  deleteBtnText: {
    color: THEME.colors.expense,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  editBtn: {
    backgroundColor: THEME.colors.charcoal,
  },
  editBtnText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
});
