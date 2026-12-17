import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { TrendingDown, TrendingUp } from 'lucide-react-native';

import { COLORS, RADIUS, SHADOWS, SPACING } from '@/constants/dashboardTheme';
import { formatINR } from '@/utils/formatters';

const MAX_BAR_HEIGHT = 104;
const VIEW_MODES = [
  { id: 'weekly', label: 'Weekly' },
  { id: 'monthly', label: 'Monthly' },
  { id: 'yearly', label: 'Yearly' },
];

/**
 * Interactive chart comparing Income, Expenses, and Savings across Weekly, Monthly, or Yearly views.
 */
export default function IncomeExpenseChart({
  analysis,
  viewMode,
  onChangeViewMode,
  hideBalance,
}) {
  const { series = [], incomeChangePct, expenseChangePct, prevLabel } = analysis || {};
  const [selectedId, setSelectedId] = useState(
    series.length > 0 ? series[series.length - 1].id : null
  );

  const selectedItem =
    series.find((s) => s.id === selectedId) || series[series.length - 1] || {
      label: '',
      income: 0,
      expense: 0,
      savings: 0,
    };

  const maxVal = Math.max(
    ...series.flatMap((s) => [s.income, s.expense]),
    1
  );

  const renderTrendBadge = (label, pct, invertColor = false) => {
    if (pct === null || pct === undefined) {
      return (
        <View style={styles.trendNeutral}>
          <Text style={styles.trendNeutralText}>{label}: —</Text>
        </View>
      );
    }
    const isUp = pct > 0;
    const isGood = invertColor ? !isUp : isUp;
    return (
      <View style={[styles.trendPill, isGood ? styles.trendGood : styles.trendBad]}>
        {isUp ? (
          <TrendingUp size={12} color={isGood ? COLORS.income : COLORS.expense} strokeWidth={2.4} />
        ) : (
          <TrendingDown size={12} color={isGood ? COLORS.income : COLORS.expense} strokeWidth={2.4} />
        )}
        <Text style={[styles.trendText, { color: isGood ? COLORS.income : COLORS.expense }]}>
          {label} {pct > 0 ? `+${pct}%` : `${pct}%`} vs {prevLabel}
        </Text>
      </View>
    );
  };

  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <View style={styles.titleWrap}>
          <Text style={styles.title}>Income vs Expense Analysis</Text>
          <Text style={styles.subtitle}>Tap any period to inspect income, spend &amp; savings</Text>
        </View>
      </View>

      {/* View Switcher */}
      <View style={styles.switchRow}>
        {VIEW_MODES.map((m) => {
          const active = viewMode === m.id;
          return (
            <Pressable
              key={m.id}
              onPress={() => onChangeViewMode(m.id)}
              style={[styles.switchBtn, active && styles.switchBtnActive]}>
              <Text style={[styles.switchText, active && styles.switchTextActive]}>
                {m.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {/* Trend Badges */}
      <View style={styles.trendsRow}>
        {renderTrendBadge('Income', incomeChangePct, false)}
        {renderTrendBadge('Expenses', expenseChangePct, true)}
      </View>

      {/* Selected Period Summary */}
      <View style={styles.selectedSummary}>
        <View style={styles.summaryCol}>
          <Text style={styles.summaryColLabel}>{selectedItem.label} Income</Text>
          <Text style={[styles.summaryColVal, styles.incomeColor]} numberOfLines={1} adjustsFontSizeToFit>
            {formatINR(selectedItem.income, { hidden: hideBalance })}
          </Text>
        </View>
        <View style={styles.summaryCol}>
          <Text style={styles.summaryColLabel}>{selectedItem.label} Expense</Text>
          <Text style={[styles.summaryColVal, styles.expenseColor]} numberOfLines={1} adjustsFontSizeToFit>
            {formatINR(selectedItem.expense, { hidden: hideBalance })}
          </Text>
        </View>
        <View style={styles.summaryCol}>
          <Text style={styles.summaryColLabel}>Savings</Text>
          <Text
            style={[
              styles.summaryColVal,
              selectedItem.savings < 0 ? styles.expenseColor : styles.incomeColor,
            ]}
            numberOfLines={1}
            adjustsFontSizeToFit>
            {formatINR(selectedItem.savings, { hidden: hideBalance })}
          </Text>
        </View>
      </View>

      {/* Grouped Bar Chart */}
      <View style={styles.chartRow}>
        {series.map((item) => {
          const isSelected = item.id === selectedItem.id;
          const incH =
            item.income === 0 ? 4 : Math.max(10, Math.round((item.income / maxVal) * MAX_BAR_HEIGHT));
          const expH =
            item.expense === 0 ? 4 : Math.max(10, Math.round((item.expense / maxVal) * MAX_BAR_HEIGHT));

          return (
            <Pressable
              key={item.id}
              onPress={() => setSelectedId(item.id)}
              style={[styles.groupCol, isSelected && styles.groupColSelected]}>
              <View style={styles.barsPair}>
                <View style={styles.barTrack}>
                  <View style={[styles.barIncome, { height: incH }]} />
                </View>
                <View style={styles.barTrack}>
                  <View style={[styles.barExpense, { height: expH }]} />
                </View>
              </View>
              <Text style={[styles.xLabel, isSelected && styles.xLabelSelected]} numberOfLines={1}>
                {item.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {/* Legend */}
      <View style={styles.legendRow}>
        <View style={styles.legendItem}>
          <View style={[styles.legendDot, { backgroundColor: COLORS.primary }]} />
          <Text style={styles.legendText}>Income</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.legendDot, { backgroundColor: '#F87171' }]} />
          <Text style={styles.legendText}>Expenses</Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.xl,
    padding: SPACING.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: SPACING.md,
    ...SHADOWS.card,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  titleWrap: {
    flex: 1,
  },
  title: {
    fontSize: 17,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  subtitle: {
    fontSize: 12,
    color: COLORS.textMuted,
    marginTop: 2,
  },
  switchRow: {
    flexDirection: 'row',
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: RADIUS.md,
    padding: 4,
    gap: 4,
  },
  switchBtn: {
    flex: 1,
    paddingVertical: 7,
    borderRadius: RADIUS.sm,
    alignItems: 'center',
  },
  switchBtnActive: {
    backgroundColor: COLORS.surface,
    ...SHADOWS.card,
  },
  switchText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textMuted,
  },
  switchTextActive: {
    color: COLORS.primaryDark,
    fontWeight: '700',
  },
  trendsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.xs,
  },
  trendPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: RADIUS.pill,
  },
  trendGood: {
    backgroundColor: COLORS.incomeBg,
  },
  trendBad: {
    backgroundColor: COLORS.expenseBg,
  },
  trendNeutral: {
    backgroundColor: COLORS.surfaceMuted,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: RADIUS.pill,
  },
  trendNeutralText: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.textMuted,
  },
  trendText: {
    fontSize: 11,
    fontWeight: '700',
  },
  selectedSummary: {
    flexDirection: 'row',
    backgroundColor: COLORS.background,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: SPACING.sm,
  },
  summaryCol: {
    flex: 1,
    gap: 2,
  },
  summaryColLabel: {
    fontSize: 11,
    color: COLORS.textMuted,
    fontWeight: '500',
  },
  summaryColVal: {
    fontSize: 14,
    fontWeight: '800',
  },
  incomeColor: {
    color: COLORS.income,
  },
  expenseColor: {
    color: COLORS.expense,
  },
  chartRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 4,
    paddingTop: SPACING.xs,
  },
  groupCol: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 6,
    borderRadius: RADIUS.sm,
  },
  groupColSelected: {
    backgroundColor: COLORS.surfaceTint,
  },
  barsPair: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 3,
    height: MAX_BAR_HEIGHT,
  },
  barTrack: {
    width: 11,
    height: MAX_BAR_HEIGHT,
    justifyContent: 'flex-end',
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: 4,
    overflow: 'hidden',
  },
  barIncome: {
    width: '100%',
    backgroundColor: COLORS.primary,
    borderRadius: 4,
  },
  barExpense: {
    width: '100%',
    backgroundColor: '#F87171',
    borderRadius: 4,
  },
  xLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.textMuted,
    marginTop: 6,
  },
  xLabelSelected: {
    color: COLORS.primaryDark,
    fontWeight: '700',
  },
  legendRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: SPACING.lg,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  legendDot: {
    width: 10,
    height: 10,
    borderRadius: RADIUS.pill,
  },
  legendText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
});
