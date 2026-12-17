import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ArrowDownLeft, ArrowUpRight, Eye, EyeOff, ShieldCheck } from 'lucide-react-native';

import { COLORS, RADIUS, SHADOWS, SPACING } from '@/constants/dashboardTheme';
import { formatINR } from '@/utils/formatters';

/**
 * Hero balance card displaying net balance with privacy toggle plus total income & expenses.
 */
export default function BalanceCard({
  totalBalance,
  totalIncome,
  totalExpense,
  hideBalance,
  onToggleHideBalance,
}) {
  return (
    <View style={styles.card}>
      {/* Subtle decorative geometry */}
      <View style={styles.decorCircleLarge} pointerEvents="none" />
      <View style={styles.decorCircleSmall} pointerEvents="none" />

      <View style={styles.topRow}>
        <View style={styles.labelGroup}>
          <Text style={styles.label}>Total Balance</Text>
          <View style={styles.statusPill}>
            <ShieldCheck size={12} color={COLORS.primarySoft} strokeWidth={2.2} />
            <Text style={styles.statusText}>All Accounts</Text>
          </View>
        </View>

        <Pressable
          onPress={onToggleHideBalance}
          accessibilityRole="button"
          accessibilityLabel={hideBalance ? 'Show balance' : 'Hide balance'}
          style={({ pressed }) => [styles.eyeButton, pressed && styles.eyePressed]}>
          {hideBalance ? (
            <EyeOff size={18} color={COLORS.textOnPrimary} strokeWidth={2} />
          ) : (
            <Eye size={18} color={COLORS.textOnPrimary} strokeWidth={2} />
          )}
        </Pressable>
      </View>

      <Text style={styles.balanceValue} numberOfLines={1} adjustsFontSizeToFit>
        {formatINR(totalBalance, { hidden: hideBalance })}
      </Text>

      <View style={styles.statsRow}>
        <View style={styles.statBox}>
          <View style={[styles.statIconWrap, styles.incomeIconBg]}>
            <ArrowDownLeft size={16} color={COLORS.primarySoft} strokeWidth={2.4} />
          </View>
          <View style={styles.statTextWrap}>
            <Text style={styles.statLabel}>Total Income</Text>
            <Text style={styles.statAmount} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>
              {formatINR(totalIncome)}
            </Text>
          </View>
        </View>

        <View style={styles.verticalDivider} />

        <View style={styles.statBox}>
          <View style={[styles.statIconWrap, styles.expenseIconBg]}>
            <ArrowUpRight size={16} color="#FECACA" strokeWidth={2.4} />
          </View>
          <View style={styles.statTextWrap}>
            <Text style={styles.statLabel}>Total Expenses</Text>
            <Text style={styles.statAmount} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>
              {formatINR(totalExpense)}
            </Text>
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.primaryDark,
    borderRadius: RADIUS.xl,
    padding: SPACING.xl,
    overflow: 'hidden',
    position: 'relative',
    ...SHADOWS.hero,
  },
  decorCircleLarge: {
    position: 'absolute',
    width: 190,
    height: 190,
    borderRadius: RADIUS.pill,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    top: -65,
    right: -45,
  },
  decorCircleSmall: {
    position: 'absolute',
    width: 110,
    height: 110,
    borderRadius: RADIUS.pill,
    backgroundColor: 'rgba(187, 247, 208, 0.08)',
    bottom: -35,
    left: -25,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: SPACING.sm,
  },
  labelGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  label: {
    fontSize: 14,
    fontWeight: '500',
    color: 'rgba(255, 255, 255, 0.84)',
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADIUS.pill,
  },
  statusText: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.primarySoft,
  },
  eyeButton: {
    width: 36,
    height: 36,
    borderRadius: RADIUS.pill,
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  eyePressed: {
    backgroundColor: 'rgba(255, 255, 255, 0.24)',
  },
  balanceValue: {
    fontSize: 34,
    fontWeight: '800',
    color: COLORS.textOnPrimary,
    letterSpacing: -0.8,
    marginBottom: SPACING.lg,
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: RADIUS.lg,
    paddingVertical: SPACING.md,
    paddingHorizontal: SPACING.md,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  statBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  statIconWrap: {
    width: 32,
    height: 32,
    borderRadius: RADIUS.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  incomeIconBg: {
    backgroundColor: 'rgba(34, 197, 94, 0.24)',
  },
  expenseIconBg: {
    backgroundColor: 'rgba(239, 68, 68, 0.24)',
  },
  statTextWrap: {
    flex: 1,
  },
  statLabel: {
    fontSize: 11,
    fontWeight: '500',
    color: 'rgba(255, 255, 255, 0.75)',
    marginBottom: 2,
  },
  statAmount: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.textOnPrimary,
  },
  verticalDivider: {
    width: 1,
    height: 30,
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
    marginHorizontal: SPACING.sm,
  },
});
