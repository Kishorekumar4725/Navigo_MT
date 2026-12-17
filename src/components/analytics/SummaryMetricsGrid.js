import React, { useState } from 'react';
import { StyleSheet, Text, View, Pressable } from 'react-native';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Percent,
  PiggyBank,
  Wallet,
  Eye,
  EyeOff
} from 'lucide-react-native';

import { COLORS, RADIUS, SHADOWS, SPACING } from '@/constants/dashboardTheme';
import { formatINR } from '@/utils/formatters';

/**
 * Displays the 5 core live financial summary cards:
 * Total Income, Total Expenses, Remaining Balance, Savings Amount, and Savings Rate (%).
 */
export default function SummaryMetricsGrid({ summary }) {
  const isNegativeSavings = summary.savingsAmount < 0;
  const [hideRemainingBalance, setHideRemainingBalance] = useState(true);
  const [hideSavingsAmount, setHideSavingsAmount] = useState(true);

  return (
    <View style={styles.container}>
      <View style={styles.row}>
        <View style={styles.card}>
          <View style={[styles.iconBox, styles.incomeBg]}>
            <ArrowDownLeft size={16} color={COLORS.income} strokeWidth={2.4} />
          </View>
          <Text style={styles.label}>Total Income</Text>
          <Text
            style={[styles.value, styles.incomeText]}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.7}>
            {formatINR(summary.totalIncome)}
          </Text>
        </View>

        <View style={styles.card}>
          <View style={[styles.iconBox, styles.expenseBg]}>
            <ArrowUpRight size={16} color={COLORS.expense} strokeWidth={2.4} />
          </View>
          <Text style={styles.label}>Total Expenses</Text>
          <Text
            style={[styles.value, styles.expenseText]}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.7}>
            {formatINR(summary.totalExpenses)}
          </Text>
        </View>
      </View>

      <View style={styles.row}>
        <View style={styles.card}>
          <View style={styles.cardTopRow}>
            <View style={[styles.iconBox, styles.neutralBg]}>
              <Wallet size={16} color={COLORS.primaryDark} strokeWidth={2.2} />
            </View>
            <Pressable
              onPress={() => setHideRemainingBalance((prev) => !prev)}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel={
                hideRemainingBalance ? 'Show remaining balance' : 'Hide remaining balance'
              }
              style={({ pressed }) => [styles.cardEyeBtn, pressed && styles.pressed]}>
              {hideRemainingBalance ? (
                <EyeOff size={15} color={COLORS.textMuted} strokeWidth={2} />
              ) : (
                <Eye size={15} color={COLORS.primaryDark} strokeWidth={2} />
              )}
            </Pressable>
          </View>
          <Text style={styles.label}>Remaining Balance</Text>
          <Text
            style={styles.value}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.7}>
            {formatINR(summary.remainingBalance, { hidden: hideRemainingBalance })}
          </Text>
        </View>

        <View style={styles.card}>
          <View style={styles.cardTopRow}>
            <View style={[styles.iconBox, isNegativeSavings ? styles.expenseBg : styles.incomeBg]}>
              <PiggyBank
                size={16}
                color={isNegativeSavings ? COLORS.expense : COLORS.income}
                strokeWidth={2.2}
              />
            </View>
            <Pressable
              onPress={() => setHideSavingsAmount((prev) => !prev)}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel={hideSavingsAmount ? 'Show savings amount' : 'Hide savings amount'}
              style={({ pressed }) => [styles.cardEyeBtn, pressed && styles.pressed]}>
              {hideSavingsAmount ? (
                <EyeOff size={15} color={COLORS.textMuted} strokeWidth={2} />
              ) : (
                <Eye size={15} color={COLORS.primaryDark} strokeWidth={2} />
              )}
            </Pressable>
          </View>
          <Text style={styles.label}>Savings Amount</Text>
          <Text
            style={[
              styles.value,
              isNegativeSavings ? styles.expenseText : styles.incomeText,
            ]}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.7}>
            {formatINR(summary.savingsAmount, { hidden: hideSavingsAmount })}
          </Text>
        </View>
      </View>

      <View style={styles.rateCard}>
        <View style={styles.rateLeft}>
          <View style={[styles.iconBox, styles.neutralBg]}>
            <Percent size={15} color={COLORS.primaryDark} strokeWidth={2.3} />
          </View>
          <View>
            <Text style={styles.rateTitle}>Savings Rate</Text>
            <Text style={styles.rateSub}>
              {summary.totalIncome > 0
                ? '(Income − Expenses) ÷ Income'
                : 'Record income to calculate savings rate'}
            </Text>
          </View>
        </View>
        <Text
          style={[
            styles.rateValue,
            summary.savingsRate < 0 ? styles.expenseText : styles.incomeText,
          ]}>
          {`${summary.savingsRate}%`}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: SPACING.sm,
  },
  row: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  card: {
    flex: 1,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    padding: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 4,
    ...SHADOWS.card,
  },
  cardTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  cardEyeBtn: {
    padding: 4,
    borderRadius: RADIUS.pill,
  },
  pressed: {
    opacity: 0.75,
  },
  iconBox: {
    width: 30,
    height: 30,
    borderRadius: RADIUS.sm,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
  incomeBg: {
    backgroundColor: COLORS.incomeBg,
  },
  expenseBg: {
    backgroundColor: COLORS.expenseBg,
  },
  neutralBg: {
    backgroundColor: COLORS.primaryLight,
  },
  label: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.textMuted,
  },
  value: {
    fontSize: 17,
    fontWeight: '800',
    color: COLORS.textPrimary,
    letterSpacing: -0.3,
  },
  incomeText: {
    color: COLORS.income,
  },
  expenseText: {
    color: COLORS.expense,
  },
  rateCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.surfaceTint,
    borderRadius: RADIUS.lg,
    padding: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.primarySoft,
    ...SHADOWS.card,
  },
  rateLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    flex: 1,
  },
  rateTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  rateSub: {
    fontSize: 11,
    color: COLORS.textMuted,
  },
  rateValue: {
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
});
