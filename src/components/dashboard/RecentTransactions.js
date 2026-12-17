import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import {
  ArrowLeftRight,
  Briefcase,
  Car,
  ChevronRight,
  Coffee,
  Receipt,
  ShoppingBag,
  Wifi,
} from 'lucide-react-native';

import { COLORS, RADIUS, SHADOWS, SPACING } from '@/constants/dashboardTheme';
import { formatINR } from '@/utils/formatters';

const TX_ICON_MAP = {
  'shopping-bag': ShoppingBag,
  briefcase: Briefcase,
  car: Car,
  wifi: Wifi,
  coffee: Coffee,
  transfer: ArrowLeftRight,
  receipt: Receipt,
};

/**
 * Displays recent income and expense transactions in INR.
 */
export default function RecentTransactions({
  title = 'Recent Transactions',
  transactions,
  hideBalance,
  showSeeAll = true,
  emptySubtitle = 'Record an expense, income, or transfer to see live activity.',
  onPressSeeAll,
  onPressTransaction,
}) {
  return (
    <View style={styles.section}>
      <View style={styles.headerRow}>
        <Text style={styles.sectionTitle}>{title}</Text>
        {showSeeAll && onPressSeeAll && (
          <Pressable
            onPress={onPressSeeAll}
            accessibilityRole="button"
            style={({ pressed }) => [styles.seeAllBtn, pressed && styles.pressed]}>
            <Text style={styles.seeAllText}>See All</Text>
            <ChevronRight size={15} color={COLORS.primary} strokeWidth={2.2} />
          </Pressable>
        )}
      </View>

      <View style={styles.card}>
        {transactions.length === 0 ? (
          <View style={styles.emptyState}>
            <Text style={styles.emptyTitle}>No transactions yet</Text>
            <Text style={styles.emptySubtitle}>{emptySubtitle}</Text>
          </View>
        ) : (
          transactions.map((tx, index) => {
            const IconComponent = TX_ICON_MAP[tx.icon] || Receipt;
            const isIncome = tx.type === 'income';
            const isCreditMovement = tx.type === 'debt' || tx.type === 'lending_repayment';
            const isDebitMovement = tx.type === 'lending' || tx.type === 'debt_repayment';
            const isTransfer = tx.type === 'transfer' || isCreditMovement || isDebitMovement;
            const isLast = index === transactions.length - 1;

            const iconColor = isIncome
              ? COLORS.income
              : isTransfer
                ? COLORS.transfer
                : COLORS.expense;
            const iconBg = isIncome
              ? COLORS.incomeBg
              : isTransfer
                ? COLORS.transferBg
                : COLORS.expenseBg;

            const accountLabel =
              tx.type === 'transfer' && tx.toAccount
                ? `${tx.account} → ${tx.toAccount}`
                : tx.account;

            const formattedAmount = hideBalance
              ? '₹ ••••'
              : isIncome || isCreditMovement
                ? formatINR(tx.amount, { showSign: true })
                : tx.type === 'transfer'
                  ? formatINR(tx.amount)
                  : formatINR(-tx.amount, { showSign: true });

            return (
              <Pressable
                key={tx.id}
                onPress={() => onPressTransaction?.(tx)}
                accessibilityRole="button"
                style={({ pressed }) => [
                  styles.row,
                  !isLast && styles.rowBorder,
                  pressed && styles.rowPressed,
                ]}>
                <View style={[styles.iconWrap, { backgroundColor: iconBg }]}>
                  <IconComponent size={18} color={iconColor} strokeWidth={2} />
                </View>

                <View style={styles.metaWrap}>
                  <Text style={styles.txTitle} numberOfLines={1}>
                    {tx.title}
                  </Text>
                  <View style={styles.metaBottomRow}>
                    <View style={styles.accountBadge}>
                      <Text style={styles.accountBadgeText} numberOfLines={1}>
                        {accountLabel}
                      </Text>
                    </View>
                    <Text style={styles.txSubtitle} numberOfLines={1}>
                      {tx.category} • {tx.time}
                    </Text>
                  </View>
                </View>

                <Text
                  style={[
                    styles.amountText,
                    isIncome
                      ? styles.incomeAmount
                      : isTransfer
                        ? styles.transferAmount
                        : styles.expenseAmount,
                  ]}>
                  {formattedAmount}
                </Text>
              </Pressable>
            );
          })
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: SPACING.md,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: COLORS.textPrimary,
    letterSpacing: -0.2,
  },
  seeAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingVertical: 2,
  },
  seeAllText: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.primary,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.xl,
    borderWidth: 1,
    borderColor: COLORS.border,
    overflow: 'hidden',
    ...SHADOWS.card,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: SPACING.md,
    paddingHorizontal: SPACING.lg,
    gap: SPACING.md,
  },
  rowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  rowPressed: {
    backgroundColor: COLORS.surfaceMuted,
  },
  iconWrap: {
    width: 42,
    height: 42,
    borderRadius: RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  metaWrap: {
    flex: 1,
    gap: 4,
  },
  metaBottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  accountBadge: {
    backgroundColor: COLORS.primaryLight,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: RADIUS.pill,
  },
  accountBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: COLORS.primaryDark,
  },
  txTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  txSubtitle: {
    fontSize: 11,
    color: COLORS.textMuted,
    flexShrink: 1,
  },
  amountText: {
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  incomeAmount: {
    color: COLORS.income,
  },
  expenseAmount: {
    color: COLORS.expense,
  },
  transferAmount: {
    color: COLORS.transfer,
  },
  pressed: {
    opacity: 0.75,
  },
  emptyState: {
    paddingVertical: SPACING.xl,
    paddingHorizontal: SPACING.lg,
    alignItems: 'center',
    gap: 4,
  },
  emptyTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  emptySubtitle: {
    fontSize: 12,
    color: COLORS.textMuted,
    textAlign: 'center',
    lineHeight: 18,
  },
});
