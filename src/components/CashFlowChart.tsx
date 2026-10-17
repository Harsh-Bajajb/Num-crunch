import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { THEME } from '../constants/theme';
import { formatPaise } from '../utils/currency';

interface DailyData {
  date: string;
  label: string;
  expense_paise: number;
  income_paise: number;
}

interface CashFlowChartProps {
  data: DailyData[];
  totalExpensePaise: number;
  periodLabel?: string;
}

export function CashFlowChart({ data, totalExpensePaise, periodLabel = 'This Month' }: CashFlowChartProps) {
  if (!data || data.length === 0) {
    return null;
  }

  // Find max expense to scale bar heights
  const maxExpense = Math.max(...data.map((d) => d.expense_paise), 1);
  const chartHeight = 110;

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View>
          <Text style={styles.eyebrow}>CASH FLOW</Text>
          <Text style={styles.amountSummary}>
            <Text style={styles.boldText}>{formatPaise(totalExpensePaise)}</Text> spent {periodLabel}
          </Text>
        </View>
      </View>

      {/* Bar graph */}
      <View style={[styles.barsWrapper, { height: chartHeight }]}>
        {data.map((item, index) => {
          const heightPercent = Math.max((item.expense_paise / maxExpense) * 100, 6);
          const isHighest = item.expense_paise === maxExpense && item.expense_paise > 0;
          const isToday = index === data.length - 1;

          let barColor = '#D2D6CF';
          if (isToday) {
            barColor = THEME.colors.accent;
          } else if (isHighest) {
            barColor = THEME.colors.charcoal;
          }

          return (
            <View key={item.date} style={styles.barColumn}>
              <View style={styles.barTrack}>
                <View
                  style={[
                    styles.barFill,
                    {
                      height: `${heightPercent}%`,
                      backgroundColor: barColor,
                    },
                  ]}
                />
              </View>
            </View>
          );
        })}
      </View>

      {/* X Axis Labels */}
      <View style={styles.labelsRow}>
        <Text style={styles.axisLabel}>{data[0]?.label || ''}</Text>
        {data.length > 6 && (
          <Text style={styles.axisLabel}>{data[Math.floor(data.length / 2)]?.label || ''}</Text>
        )}
        <Text style={styles.axisLabel}>{data[data.length - 1]?.label || ''}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: THEME.colors.surface,
    padding: THEME.spacing.lg,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    marginBottom: THEME.spacing.lg,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: THEME.spacing.md,
  },
  eyebrow: {
    fontSize: THEME.fontSize.eyebrow,
    fontWeight: '700',
    letterSpacing: 1.1,
    color: THEME.colors.textMuted,
    textTransform: 'uppercase',
    marginBottom: 4,
  },
  amountSummary: {
    fontSize: THEME.fontSize.body,
    color: THEME.colors.textSecondary,
  },
  boldText: {
    fontWeight: '700',
    color: THEME.colors.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  barsWrapper: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    paddingTop: 8,
    gap: 4,
  },
  barColumn: {
    flex: 1,
    height: '100%',
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  barTrack: {
    width: '100%',
    height: '100%',
    backgroundColor: THEME.colors.surfaceSubtle,
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  barFill: {
    width: '100%',
    minHeight: 4,
  },
  labelsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 8,
  },
  axisLabel: {
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 0.6,
    color: THEME.colors.textMuted,
    textTransform: 'uppercase',
  },
});
