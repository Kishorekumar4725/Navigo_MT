import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import {
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Info,
  Sparkles,
} from 'lucide-react-native';

import { COLORS, RADIUS, SHADOWS, SPACING } from '@/constants/dashboardTheme';
import { formatINR } from '@/utils/formatters';

const DIFFICULTY_STYLES = {
  Easy: { bg: COLORS.incomeBg, text: COLORS.income },
  Medium: { bg: COLORS.warningBg, text: COLORS.warning },
  Hard: { bg: COLORS.expenseBg, text: COLORS.expense },
};

/**
 * Smart Spending Analysis + Your Personal Savings Advisor section.
 */
export default function SavingsAdvisorSection({ patterns = [], advice, hideBalance }) {
  const [expandedId, setExpandedId] = useState(
    advice?.recommendations?.[0]?.id || null
  );

  return (
    <View style={styles.wrapper}>
      {/* Smart Spending Analysis */}
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Smart Spending Analysis</Text>
        <Text style={styles.sectionSub}>
          Patterns detected directly from your recorded transactions
        </Text>

        {patterns.length === 0 ? (
          <View style={styles.emptyBox}>
            <Info size={18} color={COLORS.primary} strokeWidth={2} />
            <Text style={styles.emptyText}>
              Add expense transactions in this period to detect spending patterns.
            </Text>
          </View>
        ) : (
          <View style={styles.patternsList}>
            {patterns.map((p) => (
              <View
                key={p.id}
                style={[
                  styles.patternRow,
                  p.type === 'warning' && styles.patternRowWarn,
                ]}>
                {p.type === 'warning' ? (
                  <AlertTriangle size={15} color={COLORS.warning} strokeWidth={2.2} />
                ) : (
                  <Info size={15} color={COLORS.primary} strokeWidth={2.2} />
                )}
                <Text style={styles.patternText}>{p.text}</Text>
              </View>
            ))}
          </View>
        )}
      </View>

      {/* Your Personal Savings Advisor */}
      <View style={styles.card}>
        <View style={styles.advisorHeader}>
          <View style={styles.advisorBadge}>
            <Sparkles size={16} color={COLORS.primary} strokeWidth={2.2} />
          </View>
          <View style={styles.advisorHeaderText}>
            <Text style={styles.sectionTitle}>Your Personal Savings Advisor</Text>
            <Text style={styles.sectionSub}>
              Prioritized by estimated monthly savings &amp; practicality
            </Text>
          </View>
        </View>

        {!advice?.hasEnoughData ? (
          <View style={styles.emptyBox}>
            <Text style={styles.emptyText}>{advice?.message}</Text>
          </View>
        ) : (
          <View style={styles.recList}>
            {advice.recommendations.map((rec) => {
              const isExpanded = expandedId === rec.id;
              const diffStyle = DIFFICULTY_STYLES[rec.difficulty] || DIFFICULTY_STYLES.Medium;

              return (
                <Pressable
                  key={rec.id}
                  onPress={() => setExpandedId(isExpanded ? null : rec.id)}
                  style={styles.recCard}>
                  <View style={styles.recTopRow}>
                    <View style={styles.recTitleWrap}>
                      <Text style={styles.recTitle}>{rec.title}</Text>
                      <Text style={styles.recProblem}>{rec.problem}</Text>
                    </View>
                    <View style={[styles.diffPill, { backgroundColor: diffStyle.bg }]}>
                      <Text style={[styles.diffText, { color: diffStyle.text }]}>
                        {rec.difficulty}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.savingsRow}>
                    <Text style={styles.savingsTag}>
                      Est. Savings: {formatINR(rec.estimatedMonthlySavings, { hidden: hideBalance })}/mo
                    </Text>
                    {isExpanded ? (
                      <ChevronUp size={16} color={COLORS.textMuted} strokeWidth={2.2} />
                    ) : (
                      <ChevronDown size={16} color={COLORS.textMuted} strokeWidth={2.2} />
                    )}
                  </View>

                  {isExpanded && (
                    <View style={styles.recDetails}>
                      <Text style={styles.detailBlock}>
                        <Text style={styles.detailKey}>Supporting Data: </Text>
                        {rec.supportingData}
                      </Text>
                      <Text style={styles.detailBlock}>
                        <Text style={styles.detailKey}>Why It Matters: </Text>
                        {rec.whyItMatters}
                      </Text>
                      <Text style={styles.detailBlock}>
                        <Text style={styles.detailKey}>Recommended Action: </Text>
                        {rec.action}
                      </Text>
                    </View>
                  )}
                </Pressable>
              );
            })}
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    gap: SPACING.md,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.xl,
    padding: SPACING.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: SPACING.md,
    ...SHADOWS.card,
  },
  advisorHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  advisorBadge: {
    width: 36,
    height: 36,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  advisorHeaderText: {
    flex: 1,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  sectionSub: {
    fontSize: 12,
    color: COLORS.textMuted,
    marginTop: 1,
  },
  emptyBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    backgroundColor: COLORS.background,
    padding: SPACING.md,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  emptyText: {
    flex: 1,
    fontSize: 12,
    color: COLORS.textMuted,
    lineHeight: 18,
  },
  patternsList: {
    gap: SPACING.sm,
  },
  patternRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: SPACING.sm,
    backgroundColor: COLORS.surfaceTint,
    padding: SPACING.md,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.primarySoft,
  },
  patternRowWarn: {
    backgroundColor: COLORS.warningBg,
    borderColor: '#FDE68A',
  },
  patternText: {
    flex: 1,
    fontSize: 12,
    color: COLORS.textPrimary,
    lineHeight: 18,
    fontWeight: '500',
  },
  recList: {
    gap: SPACING.sm,
  },
  recCard: {
    backgroundColor: COLORS.background,
    borderRadius: RADIUS.lg,
    padding: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: SPACING.sm,
  },
  recTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: SPACING.sm,
  },
  recTitleWrap: {
    flex: 1,
    gap: 2,
  },
  recTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  recProblem: {
    fontSize: 12,
    color: COLORS.textMuted,
  },
  diffPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADIUS.pill,
  },
  diffText: {
    fontSize: 10,
    fontWeight: '700',
  },
  savingsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  savingsTag: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.income,
    backgroundColor: COLORS.incomeBg,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: RADIUS.pill,
  },
  recDetails: {
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingTop: SPACING.sm,
    gap: 6,
  },
  detailBlock: {
    fontSize: 12,
    color: COLORS.textSecondary,
    lineHeight: 18,
  },
  detailKey: {
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
});
