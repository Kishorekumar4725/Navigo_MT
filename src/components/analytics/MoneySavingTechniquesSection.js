import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import {
  ChevronDown,
  ChevronUp,
  Flame,
  PiggyBank,
  SlidersHorizontal,
} from 'lucide-react-native';

import { COLORS, RADIUS, SHADOWS, SPACING } from '@/constants/dashboardTheme';
import {
  endNoSpendChallenge,
  incrementChallengeAvoided,
  startNoSpendChallenge,
} from '@/services/firestoreService';
import { build503020Comparison } from '@/utils/analyticsEngine';
import { formatINR } from '@/utils/formatters';

/**
 * Expandable Money Saving Techniques section covering:
 * A) Customizable 50/30/20 Rule, B) Zero-Based Budgeting, C) Pay Yourself First,
 * D) 7/14/30-Day No-Spend Challenge, E) 24-Hour Purchase Rule,
 * F) Expense Reduction Strategy, G) Automatic Savings Goal.
 */
export default function MoneySavingTechniquesSection({
  uid,
  summary,
  categories = [],
  challenges = [],
  hideBalance,
  onToast,
}) {
  const [expandedKey, setExpandedKey] = useState('503020');
  const [customSplit, setCustomSplit] = useState({ needs: 50, wants: 30, savings: 20 });
  const [editingSplit, setEditingSplit] = useState(false);
  const [needsInput, setNeedsInput] = useState('50');
  const [wantsInput, setWantsInput] = useState('30');
  const [savingsInput, setSavingsInput] = useState('20');
  const [autoGoalTarget, setAutoGoalTarget] = useState('');

  const ruleComparison = build503020Comparison(
    summary.totalIncome,
    categories,
    customSplit
  );

  const activeChallenge = challenges.find((c) => c.status === 'active') || null;
  const topCategory = categories[0] || null;
  const zeroBasedUnassigned = summary.totalIncome - summary.totalExpenses - Math.max(0, summary.savingsAmount);
  const paydayTransfer = Math.round((summary.totalIncome * customSplit.savings) / 100);
  const parsedAutoTarget = Number(autoGoalTarget.replace(/[^0-9.]/g, '')) || 0;
  const autoProgressPct =
    parsedAutoTarget > 0
      ? Math.min(100, Math.max(0, Math.round((summary.savingsAmount / parsedAutoTarget) * 100)))
      : 0;

  const handleSaveSplit = () => {
    const n = Math.max(0, Number(needsInput) || 0);
    const w = Math.max(0, Number(wantsInput) || 0);
    const s = Math.max(0, Number(savingsInput) || 0);
    if (n + w + s !== 100) {
      onToast?.('Needs + Wants + Savings must equal 100%');
      return;
    }
    setCustomSplit({ needs: n, wants: w, savings: s });
    setEditingSplit(false);
    onToast?.(`Budget rule updated to ${n}/${w}/${s}`);
  };

  const handleStartChallenge = async (days) => {
    if (!uid) return;
    try {
      await startNoSpendChallenge(uid, days);
      onToast?.(`${days}-Day No-Spend Challenge started!`);
    } catch {
      onToast?.('Could not start challenge');
    }
  };

  const toggleSection = (key) => {
    setExpandedKey((prev) => (prev === key ? null : key));
  };

  const renderBucketRow = (label, bucket) => (
    <View style={styles.bucketRow}>
      <View style={styles.bucketHeader}>
        <Text style={styles.bucketLabel}>{label}</Text>
        <Text style={styles.bucketNums}>
          Actual {bucket.actualPct}% ({formatINR(bucket.actualAmount, { hidden: hideBalance })}) •
          Target {bucket.targetPct}%
        </Text>
      </View>
      <View style={styles.track}>
        <View
          style={[
            styles.fill,
            {
              width: `${Math.min(100, Math.max(0, bucket.actualPct))}%`,
              backgroundColor:
                label === 'Savings'
                  ? COLORS.income
                  : bucket.actualPct > bucket.targetPct
                    ? COLORS.expense
                    : COLORS.primary,
            },
          ]}
        />
      </View>
    </View>
  );

  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <PiggyBank size={18} color={COLORS.primary} strokeWidth={2.2} />
        <Text style={styles.title}>Money Saving Techniques</Text>
      </View>
      <Text style={styles.subtitle}>
        Practical frameworks tailored to your live spending habits
      </Text>

      {/* A. 50/30/20 Budget Rule (Customizable) */}
      <View style={styles.accordionItem}>
        <Pressable onPress={() => toggleSection('503020')} style={styles.accHeader}>
          <Text style={styles.accTitle}>
            A. {customSplit.needs}/{customSplit.wants}/{customSplit.savings} Budget Rule
          </Text>
          {expandedKey === '503020' ? (
            <ChevronUp size={16} color={COLORS.textMuted} />
          ) : (
            <ChevronDown size={16} color={COLORS.textMuted} />
          )}
        </Pressable>
        {expandedKey === '503020' && (
          <View style={styles.accBody}>
            {!ruleComparison.hasIncome ? (
              <Text style={styles.bodyText}>
                Record income in this period to compare your Needs, Wants, and Savings split.
              </Text>
            ) : (
              <>
                {renderBucketRow('Needs', ruleComparison.needs)}
                {renderBucketRow('Wants', ruleComparison.wants)}
                {renderBucketRow('Savings', ruleComparison.savings)}
              </>
            )}

            <Pressable
              onPress={() => setEditingSplit((prev) => !prev)}
              style={styles.inlineLink}>
              <SlidersHorizontal size={13} color={COLORS.primary} strokeWidth={2.2} />
              <Text style={styles.inlineLinkText}>
                {editingSplit ? 'Cancel customization' : 'Customize percentages'}
              </Text>
            </Pressable>

            {editingSplit && (
              <View style={styles.splitEditor}>
                <View style={styles.splitInputsRow}>
                  <View style={styles.splitField}>
                    <Text style={styles.splitLabel}>Needs %</Text>
                    <TextInput
                      value={needsInput}
                      onChangeText={setNeedsInput}
                      keyboardType="numeric"
                      style={styles.smallInput}
                    />
                  </View>
                  <View style={styles.splitField}>
                    <Text style={styles.splitLabel}>Wants %</Text>
                    <TextInput
                      value={wantsInput}
                      onChangeText={setWantsInput}
                      keyboardType="numeric"
                      style={styles.smallInput}
                    />
                  </View>
                  <View style={styles.splitField}>
                    <Text style={styles.splitLabel}>Savings %</Text>
                    <TextInput
                      value={savingsInput}
                      onChangeText={setSavingsInput}
                      keyboardType="numeric"
                      style={styles.smallInput}
                    />
                  </View>
                </View>
                <Pressable onPress={handleSaveSplit} style={styles.primarySmallBtn}>
                  <Text style={styles.primarySmallText}>Apply Rule</Text>
                </Pressable>
              </View>
            )}
          </View>
        )}
      </View>

      {/* B. Zero-Based Budgeting */}
      <View style={styles.accordionItem}>
        <Pressable onPress={() => toggleSection('zbb')} style={styles.accHeader}>
          <Text style={styles.accTitle}>B. Zero-Based Budgeting</Text>
          {expandedKey === 'zbb' ? (
            <ChevronUp size={16} color={COLORS.textMuted} />
          ) : (
            <ChevronDown size={16} color={COLORS.textMuted} />
          )}
        </Pressable>
        {expandedKey === 'zbb' && (
          <View style={styles.accBody}>
            <Text style={styles.bodyText}>
              Assign every rupee of your {formatINR(summary.totalIncome, { hidden: hideBalance })} income
              to expenses ({formatINR(summary.totalExpenses, { hidden: hideBalance })}) and planned
              savings ({formatINR(Math.max(0, summary.savingsAmount), { hidden: hideBalance })}) so
              unallocated cash ({formatINR(zeroBasedUnassigned, { hidden: hideBalance })}) reaches ₹0.
            </Text>
          </View>
        )}
      </View>

      {/* C. Pay Yourself First */}
      <View style={styles.accordionItem}>
        <Pressable onPress={() => toggleSection('pyf')} style={styles.accHeader}>
          <Text style={styles.accTitle}>C. Pay Yourself First</Text>
          {expandedKey === 'pyf' ? (
            <ChevronUp size={16} color={COLORS.textMuted} />
          ) : (
            <ChevronDown size={16} color={COLORS.textMuted} />
          )}
        </Pressable>
        {expandedKey === 'pyf' && (
          <View style={styles.accBody}>
            <Text style={styles.bodyText}>
              {summary.totalIncome > 0
                ? `Immediately transfer ${formatINR(paydayTransfer, { hidden: hideBalance })} (${customSplit.savings}% of your income) to your savings account right after payday before spending.`
                : 'Set aside your target savings percentage immediately whenever you record new income.'}
            </Text>
          </View>
        )}
      </View>

      {/* D. No-Spend Challenge */}
      <View style={styles.accordionItem}>
        <Pressable onPress={() => toggleSection('nospend')} style={styles.accHeader}>
          <Text style={styles.accTitle}>D. No-Spend Challenge (7 / 14 / 30 Days)</Text>
          {expandedKey === 'nospend' ? (
            <ChevronUp size={16} color={COLORS.textMuted} />
          ) : (
            <ChevronDown size={16} color={COLORS.textMuted} />
          )}
        </Pressable>
        {expandedKey === 'nospend' && (
          <View style={styles.accBody}>
            {activeChallenge ? (
              <View style={styles.challengeBox}>
                <View style={styles.challengeTop}>
                  <Flame size={16} color={COLORS.primary} strokeWidth={2.2} />
                  <Text style={styles.challengeTitle}>{activeChallenge.title}</Text>
                </View>
                <Text style={styles.bodyText}>
                  Impulse purchases avoided: {activeChallenge.avoidedCount}
                </Text>
                <View style={styles.challengeBtns}>
                  <Pressable
                    onPress={() =>
                      incrementChallengeAvoided(
                        uid,
                        activeChallenge.id,
                        activeChallenge.avoidedCount
                      )
                    }
                    style={styles.primarySmallBtn}>
                    <Text style={styles.primarySmallText}>+1 Avoided Spend</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => endNoSpendChallenge(uid, activeChallenge.id)}
                    style={styles.secondarySmallBtn}>
                    <Text style={styles.secondarySmallText}>Complete</Text>
                  </Pressable>
                </View>
              </View>
            ) : (
              <>
                <Text style={styles.bodyText}>
                  Pick a challenge window to pause non-essential spending:
                </Text>
                <View style={styles.daysRow}>
                  {[7, 14, 30].map((days) => (
                    <Pressable
                      key={days}
                      onPress={() => handleStartChallenge(days)}
                      style={styles.dayBtn}>
                      <Text style={styles.dayBtnText}>{days} Days</Text>
                    </Pressable>
                  ))}
                </View>
              </>
            )}
          </View>
        )}
      </View>

      {/* E. 24-Hour Purchase Rule */}
      <View style={styles.accordionItem}>
        <Pressable onPress={() => toggleSection('24h')} style={styles.accHeader}>
          <Text style={styles.accTitle}>E. 24-Hour Purchase Rule</Text>
          {expandedKey === '24h' ? (
            <ChevronUp size={16} color={COLORS.textMuted} />
          ) : (
            <ChevronDown size={16} color={COLORS.textMuted} />
          )}
        </Pressable>
        {expandedKey === '24h' && (
          <View style={styles.accBody}>
            <Text style={styles.bodyText}>
              Wait 24 hours before any unplanned non-essential purchase
              {topCategory ? `, especially in ${topCategory.category}` : ''}. Most impulse urges
              fade within a day.
            </Text>
          </View>
        )}
      </View>

      {/* F. Expense Reduction Strategy */}
      <View style={styles.accordionItem}>
        <Pressable onPress={() => toggleSection('reduce')} style={styles.accHeader}>
          <Text style={styles.accTitle}>F. Expense Reduction Strategy</Text>
          {expandedKey === 'reduce' ? (
            <ChevronUp size={16} color={COLORS.textMuted} />
          ) : (
            <ChevronDown size={16} color={COLORS.textMuted} />
          )}
        </Pressable>
        {expandedKey === 'reduce' && (
          <View style={styles.accBody}>
            <Text style={styles.bodyText}>
              {topCategory
                ? `Your top category is ${topCategory.category} (${formatINR(topCategory.totalAmount, { hidden: hideBalance })}). Capping it at ${formatINR(Math.round(topCategory.totalAmount * 0.85), { hidden: hideBalance })} saves ${formatINR(Math.round(topCategory.totalAmount * 0.15), { hidden: hideBalance })}.`
                : 'Once expenses are logged, your highest-spending category will appear here with a realistic cap.'}
            </Text>
          </View>
        )}
      </View>

      {/* G. Automatic Savings Goal */}
      <View style={styles.accordionItem}>
        <Pressable onPress={() => toggleSection('auto')} style={styles.accHeader}>
          <Text style={styles.accTitle}>G. Automatic Savings Target</Text>
          {expandedKey === 'auto' ? (
            <ChevronUp size={16} color={COLORS.textMuted} />
          ) : (
            <ChevronDown size={16} color={COLORS.textMuted} />
          )}
        </Pressable>
        {expandedKey === 'auto' && (
          <View style={styles.accBody}>
            <Text style={styles.splitLabel}>Monthly Savings Target (₹)</Text>
            <TextInput
              value={autoGoalTarget}
              onChangeText={setAutoGoalTarget}
              keyboardType="numeric"
              placeholder="e.g. 5000"
              placeholderTextColor={COLORS.textMuted}
              style={styles.smallInput}
            />
            {parsedAutoTarget > 0 && (
              <View style={styles.bucketRow}>
                <Text style={styles.bucketNums}>
                  Current period savings: {formatINR(summary.savingsAmount, { hidden: hideBalance })} /{' '}
                  {formatINR(parsedAutoTarget)} ({autoProgressPct}%)
                </Text>
                <View style={styles.track}>
                  <View style={[styles.fill, { width: `${autoProgressPct}%` }]} />
                </View>
              </View>
            )}
          </View>
        )}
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
    gap: SPACING.sm,
    ...SHADOWS.card,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  title: {
    fontSize: 17,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  subtitle: {
    fontSize: 12,
    color: COLORS.textMuted,
    marginBottom: SPACING.xs,
  },
  accordionItem: {
    backgroundColor: COLORS.background,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    overflow: 'hidden',
  },
  accHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.md,
  },
  accTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textPrimary,
    flex: 1,
    paddingRight: SPACING.sm,
  },
  accBody: {
    paddingHorizontal: SPACING.md,
    paddingBottom: SPACING.md,
    gap: SPACING.sm,
  },
  bodyText: {
    fontSize: 12,
    color: COLORS.textSecondary,
    lineHeight: 18,
  },
  bucketRow: {
    gap: 4,
  },
  bucketHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
  },
  bucketLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  bucketNums: {
    fontSize: 11,
    color: COLORS.textMuted,
  },
  track: {
    height: 6,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.surfaceMuted,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.primary,
  },
  inlineLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 2,
  },
  inlineLinkText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.primary,
  },
  splitEditor: {
    gap: SPACING.sm,
    marginTop: 4,
  },
  splitInputsRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  splitField: {
    flex: 1,
    gap: 4,
  },
  splitLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  smallInput: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 10,
    paddingVertical: 7,
    fontSize: 13,
    color: COLORS.textPrimary,
  },
  primarySmallBtn: {
    backgroundColor: COLORS.primary,
    borderRadius: RADIUS.sm,
    paddingVertical: 9,
    paddingHorizontal: SPACING.md,
    alignItems: 'center',
  },
  primarySmallText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textOnPrimary,
  },
  secondarySmallBtn: {
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: RADIUS.sm,
    paddingVertical: 9,
    paddingHorizontal: SPACING.md,
    alignItems: 'center',
  },
  secondarySmallText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  daysRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  dayBtn: {
    flex: 1,
    backgroundColor: COLORS.primaryLight,
    borderRadius: RADIUS.sm,
    paddingVertical: 9,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.primarySoft,
  },
  dayBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.primaryDark,
  },
  challengeBox: {
    backgroundColor: COLORS.surfaceTint,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.primarySoft,
    gap: SPACING.sm,
  },
  challengeTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  challengeTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.primaryDark,
  },
  challengeBtns: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
});
