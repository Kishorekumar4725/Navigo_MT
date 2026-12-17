import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { TrendingDown, TrendingUp } from 'lucide-react-native';

import { COLORS, RADIUS, SHADOWS, SPACING } from '@/constants/dashboardTheme';
import { formatINR } from '@/utils/formatters';

const MAX_BAR_HEIGHT = 112;

/**
 * Interactive monthly expense bar chart card driven by live transaction totals.
 */
export default function MonthlyExpenseChart({ data = [], monthlyBudget = 0, hideBalance }) {
  const [selectedId, setSelectedId] = useState(
    data.length > 0 ? data[data.length - 1].id : null
  );

  const selectedIndex = Math.max(
    0,
    data.findIndex((item) => item.id === selectedId)
  );
  const activeIndex = selectedId && selectedIndex >= 0 ? selectedIndex : Math.max(0, data.length - 1);
  const selectedItem = data[activeIndex] || { id: 'current', month: 'Now', amount: 0 };
  const prevItem = activeIndex > 0 ? data[activeIndex - 1] : null;

  const sixMonthTotal = data.reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
  const maxBarAmount = Math.max(...data.map((item) => Number(item.amount) || 0), monthlyBudget || 0);

  // Live month-over-month percentage change
  let trendLabel = 'No prior data';
  let trendDirection = 'neutral';
  if (prevItem && prevItem.amount > 0) {
    const pctChange = ((selectedItem.amount - prevItem.amount) / prevItem.amount) * 100;
    const rounded = Math.abs(pctChange).toFixed(1).replace(/\.0$/, '');
    if (pctChange > 0) {
      trendLabel = `+${rounded}% vs ${prevItem.month}`;
      trendDirection = 'up';
    } else if (pctChange < 0) {
      trendLabel = `-${rounded}% vs ${prevItem.month}`;
      trendDirection = 'down';
    } else {
      trendLabel = `0% vs ${prevItem.month}`;
    }
  } else if (selectedItem.amount > 0 && prevItem) {
    trendLabel = `First spend vs ${prevItem.month}`;
  }

  const hasBudget = monthlyBudget > 0;
  const shareRatio = hasBudget
    ? Math.min(selectedItem.amount / monthlyBudget, 1)
    : sixMonthTotal > 0
      ? Math.min(selectedItem.amount / sixMonthTotal, 1)
      : 0;
  const sharePercent = Math.round(shareRatio * 100);

  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <View style={styles.headerTextWrap}>
          <Text style={styles.title}>Monthly Expense Overview</Text>
          <Text style={styles.subtitle}>
            {sixMonthTotal > 0
              ? 'Tap any bar to inspect monthly spend'
              : 'Live expenses will appear here once recorded'}
          </Text>
        </View>

        <View
          style={[
            styles.trendPill,
            trendDirection === 'up' && styles.trendPillUp,
            trendDirection === 'neutral' && styles.trendPillNeutral,
          ]}>
          {trendDirection === 'up' ? (
            <TrendingUp size={13} color={COLORS.expense} strokeWidth={2.4} />
          ) : trendDirection === 'down' ? (
            <TrendingDown size={13} color={COLORS.primary} strokeWidth={2.4} />
          ) : null}
          <Text
            style={[
              styles.trendText,
              trendDirection === 'up' && styles.trendTextUp,
              trendDirection === 'neutral' && styles.trendTextNeutral,
            ]}>
            {trendLabel}
          </Text>
        </View>
      </View>

      <View style={styles.selectedSummaryRow}>
        <View>
          <Text style={styles.selectedMonthLabel}>{selectedItem.month} Spending</Text>
          <Text style={styles.selectedAmount}>
            {formatINR(selectedItem.amount, { hidden: hideBalance })}
          </Text>
        </View>
        <View style={styles.budgetInfo}>
          <Text style={styles.budgetLabel}>
            {hasBudget ? 'Budget' : '6-Month Total'}:{' '}
            {formatINR(hasBudget ? monthlyBudget : sixMonthTotal, { hidden: hideBalance })}
          </Text>
          <Text style={styles.budgetPercent}>
            {hasBudget ? `${sharePercent}% used` : `${sharePercent}% of 6-mo`}
          </Text>
        </View>
      </View>

      {/* Progress Bar */}
      <View style={styles.progressTrack}>
        <View style={[styles.progressFill, { width: `${sharePercent}%` }]} />
      </View>

      {/* Responsive Bar Chart */}
      <View style={styles.chartArea}>
        {data.map((item) => {
          const isSelected = item.id === selectedItem.id;
          const amount = Number(item.amount) || 0;
          const barHeight =
            amount === 0 || maxBarAmount === 0
              ? 6
              : Math.max(14, Math.round((amount / maxBarAmount) * MAX_BAR_HEIGHT));
          const barLabel = hideBalance ? '••' : formatINR(amount);

          return (
            <Pressable
              key={item.id}
              onPress={() => setSelectedId(item.id)}
              accessibilityRole="button"
              accessibilityLabel={`${item.month} expenses ${formatINR(amount)}`}
              style={styles.barColumn}>
              <Text
                style={[styles.barValueText, isSelected && styles.barValueSelected]}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.65}>
                {barLabel}
              </Text>
              <View style={styles.barTrack}>
                <View
                  style={[
                    styles.barFill,
                    { height: barHeight },
                    amount === 0
                      ? styles.barFillEmpty
                      : isSelected
                        ? styles.barFillSelected
                        : styles.barFillDefault,
                  ]}
                />
              </View>
              <Text style={[styles.monthLabel, isSelected && styles.monthLabelSelected]}>
                {item.month}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.xl,
    padding: SPACING.xl,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...SHADOWS.card,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: SPACING.sm,
    marginBottom: SPACING.md,
  },
  headerTextWrap: {
    flex: 1,
  },
  title: {
    fontSize: 17,
    fontWeight: '700',
    color: COLORS.textPrimary,
    letterSpacing: -0.2,
  },
  subtitle: {
    fontSize: 12,
    color: COLORS.textMuted,
    marginTop: 2,
  },
  trendPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.primaryLight,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADIUS.pill,
  },
  trendPillUp: {
    backgroundColor: COLORS.expenseBg,
  },
  trendPillNeutral: {
    backgroundColor: COLORS.surfaceMuted,
  },
  trendText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.primaryDark,
  },
  trendTextUp: {
    color: COLORS.expense,
  },
  trendTextNeutral: {
    color: COLORS.textMuted,
  },
  selectedSummaryRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    marginBottom: SPACING.sm,
  },
  selectedMonthLabel: {
    fontSize: 12,
    fontWeight: '500',
    color: COLORS.textMuted,
  },
  selectedAmount: {
    fontSize: 22,
    fontWeight: '800',
    color: COLORS.textPrimary,
    letterSpacing: -0.4,
    marginTop: 2,
  },
  budgetInfo: {
    alignItems: 'flex-end',
  },
  budgetLabel: {
    fontSize: 12,
    color: COLORS.textSecondary,
    fontWeight: '500',
  },
  budgetPercent: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.primary,
    marginTop: 2,
  },
  progressTrack: {
    height: 6,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.surfaceMuted,
    overflow: 'hidden',
    marginBottom: SPACING.xl,
  },
  progressFill: {
    height: '100%',
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.primary,
  },
  chartArea: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: SPACING.xs,
    paddingTop: SPACING.xs,
  },
  barColumn: {
    flex: 1,
    alignItems: 'center',
  },
  barValueText: {
    fontSize: 10,
    fontWeight: '600',
    color: COLORS.textMuted,
    marginBottom: 6,
  },
  barValueSelected: {
    color: COLORS.primaryDark,
    fontWeight: '700',
  },
  barTrack: {
    width: '100%',
    maxWidth: 32,
    height: MAX_BAR_HEIGHT,
    justifyContent: 'flex-end',
    alignItems: 'center',
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: RADIUS.sm,
    overflow: 'hidden',
  },
  barFill: {
    width: '100%',
    borderRadius: RADIUS.sm,
  },
  barFillEmpty: {
    backgroundColor: COLORS.borderStrong,
  },
  barFillDefault: {
    backgroundColor: COLORS.primarySoft,
  },
  barFillSelected: {
    backgroundColor: COLORS.primary,
  },
  monthLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textMuted,
    marginTop: SPACING.sm,
  },
  monthLabelSelected: {
    color: COLORS.primaryDark,
    fontWeight: '700',
  },
});
