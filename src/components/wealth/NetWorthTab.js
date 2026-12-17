import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Sparkles } from 'lucide-react-native';

import { COLORS, RADIUS, SHADOWS, SPACING } from '@/constants/dashboardTheme';
import { formatINR } from '@/utils/formatters';
import { generateWealthInsights } from '@/utils/wealthEngine';

/**
 * My Net Worth view showing Assets (Cash/Banks + Investments + Receivables)
 * minus Liabilities (Debts/Loans), with zero double-counting.
 */
export default function NetWorthTab({ netWorthData, hideBalance }) {
  const insights = generateWealthInsights(netWorthData);
  const {
    cashAndBanks,
    totalInvestments,
    totalReceivables,
    totalAssets,
    totalLiabilities,
    netWorth,
    debtToAssetRatio,
  } = netWorthData;

  const totalBarBase = Math.max(totalAssets, 1);

  return (
    <View style={styles.container}>
      <View style={styles.heroCard}>
        <Text style={styles.heroLabel}>My Net Worth</Text>
        <Text style={styles.heroValue} numberOfLines={1} adjustsFontSizeToFit>
          {formatINR(netWorth, { hidden: hideBalance })}
        </Text>
        <Text style={styles.heroFormula}>
          Total Assets ({formatINR(totalAssets, { hidden: hideBalance })}) − Liabilities (
          {formatINR(totalLiabilities, { hidden: hideBalance })})
        </Text>
      </View>

      <View style={styles.grid}>
        <View style={styles.cell}>
          <Text style={styles.cellLabel}>Cash &amp; Banks</Text>
          <Text style={styles.cellVal}>{formatINR(cashAndBanks, { hidden: hideBalance })}</Text>
        </View>
        <View style={styles.cell}>
          <Text style={styles.cellLabel}>Investments</Text>
          <Text style={styles.cellVal}>{formatINR(totalInvestments, { hidden: hideBalance })}</Text>
        </View>
        <View style={styles.cell}>
          <Text style={styles.cellLabel}>Receivables</Text>
          <Text style={styles.cellVal}>{formatINR(totalReceivables, { hidden: hideBalance })}</Text>
        </View>
        <View style={styles.cell}>
          <Text style={styles.cellLabel}>Liabilities</Text>
          <Text style={[styles.cellVal, styles.lossText]}>
            {formatINR(totalLiabilities, { hidden: hideBalance })}
          </Text>
        </View>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Asset Composition</Text>
        {[
          { label: 'Cash & Bank Balances', value: cashAndBanks, color: COLORS.primary },
          { label: 'Investments & SIPs', value: totalInvestments, color: COLORS.primaryDark },
          { label: 'Money Lent (Receivables)', value: totalReceivables, color: COLORS.transfer },
        ].map((row) => {
          const pct = totalAssets > 0 ? Math.round((row.value / totalBarBase) * 100) : 0;
          return (
            <View key={row.label} style={styles.barRow}>
              <View style={styles.barHeader}>
                <Text style={styles.barLabel}>{row.label}</Text>
                <Text style={styles.barVal}>
                  {formatINR(row.value, { hidden: hideBalance })} ({pct}%)
                </Text>
              </View>
              <View style={styles.track}>
                <View style={[styles.fill, { width: `${pct}%`, backgroundColor: row.color }]} />
              </View>
            </View>
          );
        })}
        <Text style={styles.ratioNote}>Debt-to-Asset Ratio: {debtToAssetRatio}%</Text>
      </View>

      <View style={styles.card}>
        <View style={styles.insightHeader}>
          <Sparkles size={16} color={COLORS.primary} strokeWidth={2.2} />
          <Text style={styles.cardTitle}>Wealth &amp; Net Worth Insights</Text>
        </View>
        {insights.map((line, i) => (
          <View key={i} style={styles.insightRow}>
            <Text style={styles.insightText}>• {line}</Text>
          </View>
        ))}
        <Text style={styles.disclaimer}>
          Educational insights based on your recorded data. Not financial advice or a credit rating.
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: SPACING.md },
  heroCard: {
    backgroundColor: COLORS.primaryDark,
    borderRadius: RADIUS.xl,
    padding: SPACING.xl,
    gap: 4,
    ...SHADOWS.hero,
  },
  heroLabel: { fontSize: 13, color: 'rgba(255,255,255,0.8)', fontWeight: '600' },
  heroValue: { fontSize: 32, fontWeight: '800', color: COLORS.textOnPrimary, letterSpacing: -0.6 },
  heroFormula: { fontSize: 11, color: COLORS.primarySoft, marginTop: 4 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.sm },
  cell: {
    width: '48.5%',
    flexGrow: 1,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    padding: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...SHADOWS.card,
  },
  cellLabel: { fontSize: 11, color: COLORS.textMuted, fontWeight: '600' },
  cellVal: { fontSize: 16, fontWeight: '800', color: COLORS.textPrimary, marginTop: 2 },
  lossText: { color: COLORS.expense },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.xl,
    padding: SPACING.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: SPACING.sm,
    ...SHADOWS.card,
  },
  cardTitle: { fontSize: 15, fontWeight: '700', color: COLORS.textPrimary },
  barRow: { gap: 4 },
  barHeader: { flexDirection: 'row', justifyContent: 'space-between' },
  barLabel: { fontSize: 12, color: COLORS.textSecondary, fontWeight: '500' },
  barVal: { fontSize: 12, color: COLORS.primaryDark, fontWeight: '700' },
  track: { height: 7, borderRadius: RADIUS.pill, backgroundColor: COLORS.surfaceMuted, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: RADIUS.pill },
  ratioNote: { fontSize: 12, fontWeight: '700', color: COLORS.textSecondary, marginTop: 4 },
  insightHeader: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  insightRow: { backgroundColor: COLORS.surfaceTint, padding: SPACING.sm, borderRadius: RADIUS.sm },
  insightText: { fontSize: 12, color: COLORS.textPrimary, lineHeight: 18 },
  disclaimer: { fontSize: 11, color: COLORS.textMuted, fontStyle: 'italic' },
});
