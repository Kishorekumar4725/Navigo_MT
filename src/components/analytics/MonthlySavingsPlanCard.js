import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Check, Edit3, X } from 'lucide-react-native';

import { COLORS, RADIUS, SHADOWS, SPACING } from '@/constants/dashboardTheme';
import { formatINR } from '@/utils/formatters';

/**
 * Personalized Monthly Savings Plan generated from live income & essential/non-essential expenses.
 * Users can accept, edit the reduction target, or reject the recommendation.
 */
export default function MonthlySavingsPlanCard({ plan, hideBalance, onPlanAction }) {
  const [status, setStatus] = useState('pending'); // 'pending' | 'accepted' | 'rejected'
  const [editing, setEditing] = useState(false);
  const [customReduction, setCustomReduction] = useState(
    String(plan?.recommendedReduction || 0)
  );

  useEffect(() => {
    setCustomReduction(String(plan?.recommendedReduction || 0));
  }, [plan?.recommendedReduction]);

  const activeReduction = Number(customReduction.replace(/[^0-9.]/g, '')) || 0;
  const expectedSavings = (plan?.currentSavings || 0) + activeReduction;

  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <View style={styles.titleWrap}>
          <Text style={styles.title}>Personalized Monthly Savings Plan</Text>
          <Text style={styles.subtitle}>Based on your recorded income &amp; expense mix</Text>
        </View>
        {status !== 'pending' && (
          <View
            style={[
              styles.statusPill,
              status === 'accepted' ? styles.acceptedBg : styles.rejectedBg,
            ]}>
            <Text
              style={[
                styles.statusText,
                status === 'accepted' ? styles.acceptedText : styles.rejectedText,
              ]}>
              {status === 'accepted' ? 'Accepted' : 'Dismissed'}
            </Text>
          </View>
        )}
      </View>

      <View style={styles.grid}>
        <View style={styles.row}>
          <Text style={styles.keyLabel}>Monthly Income</Text>
          <Text style={styles.valText}>
            {formatINR(plan?.monthlyIncome || 0, { hidden: hideBalance })}
          </Text>
        </View>
        <View style={styles.row}>
          <Text style={styles.keyLabel}>Essential Expenses</Text>
          <Text style={styles.valText}>
            {formatINR(plan?.essentialExpenses || 0, { hidden: hideBalance })}
          </Text>
        </View>
        <View style={styles.row}>
          <Text style={styles.keyLabel}>Non-Essential Expenses</Text>
          <Text style={styles.valText}>
            {formatINR(plan?.nonEssentialExpenses || 0, { hidden: hideBalance })}
          </Text>
        </View>
        <View style={styles.row}>
          <Text style={styles.keyLabel}>Recommended Reduction</Text>
          <Text style={[styles.valText, styles.highlightGreen]}>
            {formatINR(activeReduction, { hidden: hideBalance })}
          </Text>
        </View>
        <View style={styles.row}>
          <Text style={styles.keyLabel}>Suggested Savings Target</Text>
          <Text style={styles.valText}>
            {formatINR(plan?.suggestedSavingsTarget || 0, { hidden: hideBalance })}
          </Text>
        </View>
        <View style={[styles.row, styles.totalRow]}>
          <Text style={styles.totalKey}>Expected Monthly Savings</Text>
          <Text style={styles.totalVal}>
            {formatINR(expectedSavings, { hidden: hideBalance })}
          </Text>
        </View>
      </View>

      {editing && (
        <View style={styles.editBox}>
          <Text style={styles.editLabel}>Adjust Expense Reduction (₹)</Text>
          <TextInput
            value={customReduction}
            onChangeText={setCustomReduction}
            keyboardType="numeric"
            placeholder="e.g. 1500"
            placeholderTextColor={COLORS.textMuted}
            style={styles.input}
          />
        </View>
      )}

      <View style={styles.actionsRow}>
        <Pressable
          onPress={() => {
            setStatus('accepted');
            setEditing(false);
            onPlanAction?.(`Savings plan accepted (${formatINR(expectedSavings)}/mo target)`);
          }}
          style={styles.acceptBtn}>
          <Check size={14} color={COLORS.textOnPrimary} strokeWidth={2.4} />
          <Text style={styles.acceptText}>Accept</Text>
        </Pressable>

        <Pressable
          onPress={() => setEditing((prev) => !prev)}
          style={styles.editBtn}>
          <Edit3 size={14} color={COLORS.primaryDark} strokeWidth={2.1} />
          <Text style={styles.editBtnText}>{editing ? 'Done' : 'Edit'}</Text>
        </Pressable>

        <Pressable
          onPress={() => {
            setStatus('rejected');
            setEditing(false);
            onPlanAction?.('Plan recommendation dismissed');
          }}
          style={styles.rejectBtn}>
          <X size={14} color={COLORS.expense} strokeWidth={2.2} />
          <Text style={styles.rejectText}>Reject</Text>
        </Pressable>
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
    gap: SPACING.sm,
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
  statusPill: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: RADIUS.pill,
  },
  acceptedBg: {
    backgroundColor: COLORS.incomeBg,
  },
  rejectedBg: {
    backgroundColor: COLORS.expenseBg,
  },
  statusText: {
    fontSize: 11,
    fontWeight: '700',
  },
  acceptedText: {
    color: COLORS.income,
  },
  rejectedText: {
    color: COLORS.expense,
  },
  grid: {
    backgroundColor: COLORS.background,
    borderRadius: RADIUS.lg,
    padding: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 8,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  keyLabel: {
    fontSize: 12,
    color: COLORS.textSecondary,
    fontWeight: '500',
  },
  valText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  highlightGreen: {
    color: COLORS.income,
  },
  totalRow: {
    borderTopWidth: 1,
    borderTopColor: COLORS.borderStrong,
    paddingTop: 8,
    marginTop: 2,
  },
  totalKey: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.primaryDark,
  },
  totalVal: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.primaryDark,
  },
  editBox: {
    gap: 6,
  },
  editLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  input: {
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: RADIUS.md,
    paddingHorizontal: SPACING.md,
    paddingVertical: 9,
    fontSize: 14,
    color: COLORS.textPrimary,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  acceptBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    backgroundColor: COLORS.primary,
    paddingVertical: 10,
    borderRadius: RADIUS.md,
  },
  acceptText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textOnPrimary,
  },
  editBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    backgroundColor: COLORS.primaryLight,
    paddingVertical: 10,
    borderRadius: RADIUS.md,
  },
  editBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.primaryDark,
  },
  rejectBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    backgroundColor: COLORS.expenseBg,
    paddingVertical: 10,
    borderRadius: RADIUS.md,
  },
  rejectText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.expense,
  },
});
