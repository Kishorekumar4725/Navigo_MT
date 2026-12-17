import { PieChart } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, G } from 'react-native-svg';

import { COLORS, RADIUS, SHADOWS, SPACING } from '@/constants/dashboardTheme';
import { formatINR } from '@/utils/formatters';

const SIZE = 176;
const STROKE_WIDTH = 28;
const RADIUS_RING = (SIZE - STROKE_WIDTH) / 2;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS_RING;

/**
 * Interactive SVG Doughnut Chart for Expense Category Analysis.
 * Tapping any category shows total spent, count, average, %, prior comparison, and recent items.
 */
export default function CategoryDoughnutChart({ categoryAnalysis, hideBalance }) {
  const { totalExpenses = 0, categories = [] } = categoryAnalysis || {};
  const [selectedCategory, setSelectedCategory] = useState(
    categories[0]?.category || null
  );

  useEffect(() => {
    if (categories.length > 0 && !categories.some((c) => c.category === selectedCategory)) {
      setSelectedCategory(categories[0].category);
    } else if (categories.length === 0) {
      setSelectedCategory(null);
    }
  }, [categories, selectedCategory]);

  const activeCat =
    categories.find((c) => c.category === selectedCategory) || categories[0] || null;
  const topCat = categories[0] || null;

  let cumulativeOffset = 0;

  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <View style={styles.titleWrap}>
          <Text style={styles.title}>Expense Category Analysis</Text>
          <Text style={styles.subtitle}>
            {topCat
              ? `Highest spend: ${topCat.category} (${topCat.percentage}%)`
              : 'No expenses recorded in this period'}
          </Text>
        </View>
      </View>

      {categories.length === 0 ? (
        <View style={styles.emptyBox}>
          <PieChart size={25} color={COLORS.primary} strokeWidth={2} />
          <Text style={styles.emptyText}>
            Record expenses to see your interactive category breakdown.
          </Text>
        </View>
      ) : (
        <>
          <View style={styles.chartRow}>
            <View style={styles.svgContainer}>
              <Svg width={SIZE} height={SIZE}>
                <G rotation="-90" origin={`${SIZE / 2}, ${SIZE / 2}`}>
                  {categories.map((cat) => {
                    const fraction = totalExpenses > 0 ? cat.totalAmount / totalExpenses : 0;
                    const strokeLength = fraction * CIRCUMFERENCE;
                    const strokeDasharray = `${strokeLength} ${CIRCUMFERENCE}`;
                    const strokeDashoffset = -cumulativeOffset;
                    cumulativeOffset += strokeLength;
                    const isActive = activeCat?.category === cat.category;

                    return (
                      <Circle
                        key={cat.category}
                        cx={SIZE / 2}
                        cy={SIZE / 2}
                        r={RADIUS_RING}
                        fill="transparent"
                        stroke={cat.color}
                        strokeWidth={isActive ? STROKE_WIDTH + 5 : STROKE_WIDTH}
                        strokeDasharray={strokeDasharray}
                        strokeDashoffset={strokeDashoffset}
                        onPress={() => setSelectedCategory(cat.category)}
                      />
                    );
                  })}
                </G>
              </Svg>
              <View style={styles.centerLabel} pointerEvents="none">
                <Text style={styles.centerSub}>{activeCat?.category || 'Expenses'}</Text>
                <Text style={styles.centerVal} numberOfLines={1} adjustsFontSizeToFit>
                  {activeCat ? `${activeCat.percentage}%` : '0%'}
                </Text>
              </View>
            </View>

            {/* Category Legend Chips */}
            <View style={styles.legendCol}>
              {categories.map((cat) => {
                const isActive = activeCat?.category === cat.category;
                return (
                  <Pressable
                    key={cat.category}
                    onPress={() => setSelectedCategory(cat.category)}
                    style={[styles.legendItem, isActive && styles.legendItemActive]}>
                    <View style={[styles.dot, { backgroundColor: cat.color }]} />
                    <Text style={styles.legendName} numberOfLines={1}>
                      {cat.category}
                    </Text>
                    <Text style={styles.legendPct}>{cat.percentage}%</Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          {/* Selected Category Detail Panel */}
          {activeCat && (
            <View style={styles.detailBox}>
              <View style={styles.detailHeader}>
                <View style={styles.detailTitleRow}>
                  <View style={[styles.dot, { backgroundColor: activeCat.color }]} />
                  <Text style={styles.detailTitle}>{activeCat.category}</Text>
                </View>
                <Text style={styles.detailComparison}>
                  {activeCat.changePercent === null
                    ? 'No prior period data'
                    : `${activeCat.changePercent > 0 ? '+' : ''}${activeCat.changePercent}% vs prev`}
                </Text>
              </View>

              <View style={styles.metricsRow}>
                <View style={styles.metricCell}>
                  <Text style={styles.metricLabel}>Total Spent</Text>
                  <Text style={styles.metricVal} numberOfLines={1} adjustsFontSizeToFit>
                    {formatINR(activeCat.totalAmount, { hidden: hideBalance })}
                  </Text>
                </View>
                <View style={styles.metricCell}>
                  <Text style={styles.metricLabel}>Transactions</Text>
                  <Text style={styles.metricVal}>{activeCat.count}</Text>
                </View>
                <View style={styles.metricCell}>
                  <Text style={styles.metricLabel}>Avg Spend</Text>
                  <Text style={styles.metricVal} numberOfLines={1} adjustsFontSizeToFit>
                    {formatINR(Math.round(activeCat.average), { hidden: hideBalance })}
                  </Text>
                </View>
              </View>

              {activeCat.recentTransactions.length > 0 && (
                <View style={styles.recentWrap}>
                  <Text style={styles.recentTitle}>Recent in {activeCat.category}</Text>
                  {activeCat.recentTransactions.slice(0, 3).map((tx) => (
                    <View key={tx.id} style={styles.recentRow}>
                      <Text style={styles.recentTxTitle} numberOfLines={1}>
                        {tx.title}
                      </Text>
                      <Text style={styles.recentTxAmt}>
                        {formatINR(tx.amount, { hidden: hideBalance })}
                      </Text>
                    </View>
                  ))}
                </View>
              )}
            </View>
          )}
        </>
      )}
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
    color: COLORS.primaryDark,
    fontWeight: '600',
    marginTop: 2,
  },
  emptyBox: {
    alignItems: 'center',
    paddingVertical: SPACING.xl,
    gap: SPACING.sm,
  },
  emptyText: {
    fontSize: 12,
    color: COLORS.textMuted,
    textAlign: 'center',
  },
  chartRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    flexWrap: 'wrap',
  },
  svgContainer: {
    width: SIZE,
    height: SIZE,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  centerLabel: {
    position: 'absolute',
    width: 96,
    alignItems: 'center',
  },
  centerSub: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.textMuted,
    textAlign: 'center',
  },
  centerVal: {
    fontSize: 20,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  legendCol: {
    flex: 1,
    minWidth: 140,
    gap: 6,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: RADIUS.sm,
  },
  legendItemActive: {
    backgroundColor: COLORS.surfaceTint,
  },
  dot: {
    width: 9,
    height: 9,
    borderRadius: RADIUS.pill,
  },
  legendName: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  legendPct: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.textMuted,
  },
  detailBox: {
    backgroundColor: COLORS.background,
    borderRadius: RADIUS.lg,
    padding: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: SPACING.md,
  },
  detailHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  detailTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  detailTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  detailComparison: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.primaryDark,
    backgroundColor: COLORS.primaryLight,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADIUS.pill,
  },
  metricsRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  metricCell: {
    flex: 1,
    backgroundColor: COLORS.surface,
    padding: SPACING.sm,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  metricLabel: {
    fontSize: 10,
    fontWeight: '600',
    color: COLORS.textMuted,
  },
  metricVal: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.textPrimary,
    marginTop: 2,
  },
  recentWrap: {
    gap: 6,
  },
  recentTitle: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  recentRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  recentTxTitle: {
    flex: 1,
    fontSize: 12,
    color: COLORS.textPrimary,
    paddingRight: SPACING.sm,
  },
  recentTxAmt: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
});
