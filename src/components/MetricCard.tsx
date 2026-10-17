import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { THEME } from '../constants/theme';
import { formatPaise } from '../utils/currency';

interface NetWorthCardProps {
  totalNetWorthPaise: number;
  accountsCount: number;
}

export function NetWorthCard({ totalNetWorthPaise, accountsCount }: NetWorthCardProps) {
  return (
    <View style={styles.netWorthContainer}>
      <View style={styles.netWorthHeader}>
        <Text style={styles.netWorthEyebrow}>NET WORTH</Text>
        <Text style={styles.netWorthAccounts}>
          {accountsCount} {accountsCount === 1 ? 'account' : 'accounts'}
        </Text>
      </View>
      <Text style={styles.netWorthFigure}>{formatPaise(totalNetWorthPaise)}</Text>
      <View style={styles.netWorthFooter}>
        <View style={styles.statusDot} />
        <Text style={styles.netWorthSubtitle}>Combined offline balance</Text>
      </View>
    </View>
  );
}

interface SplitSummaryGridProps {
  incomePaise: number;
  expensePaise: number;
  netPaise: number;
}

export function SplitSummaryGrid({ incomePaise, expensePaise, netPaise }: SplitSummaryGridProps) {
  return (
    <View style={styles.gridContainer}>
      <View style={styles.gridColumn}>
        <Text style={styles.gridLabel}>INCOME</Text>
        <Text style={[styles.gridValue, styles.incomeText]}>{formatPaise(incomePaise)}</Text>
      </View>

      <View style={[styles.gridColumn, styles.gridBorderLeft]}>
        <Text style={styles.gridLabel}>SPENT</Text>
        <Text style={[styles.gridValue, styles.expenseText]}>{formatPaise(expensePaise)}</Text>
      </View>

      <View style={[styles.gridColumn, styles.gridBorderLeft]}>
        <Text style={styles.gridLabel}>NET</Text>
        <Text style={[styles.gridValue, netPaise >= 0 ? styles.incomeText : styles.expenseText]}>
          {formatPaise(netPaise, { showSign: true })}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  netWorthContainer: {
    backgroundColor: THEME.colors.charcoal,
    padding: THEME.spacing.xl,
    borderWidth: 1,
    borderColor: THEME.colors.charcoalLight,
    marginBottom: THEME.spacing.md,
  },
  netWorthHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  netWorthEyebrow: {
    fontSize: THEME.fontSize.eyebrow,
    fontWeight: '700',
    letterSpacing: 1.2,
    color: 'rgba(255, 255, 255, 0.6)',
    textTransform: 'uppercase',
  },
  netWorthAccounts: {
    fontSize: 10,
    fontWeight: '600',
    color: 'rgba(255, 255, 255, 0.5)',
  },
  netWorthFigure: {
    fontSize: 34,
    fontWeight: '700',
    color: '#FFFFFF',
    fontVariant: ['tabular-nums'],
    letterSpacing: -0.8,
    marginVertical: 4,
  },
  netWorthFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
    gap: 6,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#34D399',
  },
  netWorthSubtitle: {
    fontSize: 11,
    color: 'rgba(255, 255, 255, 0.65)',
  },

  // 3-Column Split summary
  gridContainer: {
    flexDirection: 'row',
    backgroundColor: THEME.colors.surface,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    marginBottom: THEME.spacing.lg,
  },
  gridColumn: {
    flex: 1,
    paddingVertical: 14,
    paddingHorizontal: 12,
  },
  gridBorderLeft: {
    borderLeftWidth: 1,
    borderLeftColor: THEME.colors.border,
  },
  gridLabel: {
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 0.9,
    color: THEME.colors.textMuted,
    marginBottom: 4,
    textTransform: 'uppercase',
  },
  gridValue: {
    fontSize: 15,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
    letterSpacing: -0.3,
  },
  incomeText: {
    color: THEME.colors.income,
  },
  expenseText: {
    color: THEME.colors.textPrimary,
  },
});
