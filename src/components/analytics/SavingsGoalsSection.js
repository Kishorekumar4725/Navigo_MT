import React, { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Plus, Target, Trash2, X } from 'lucide-react-native';

import { COLORS, RADIUS, SHADOWS, SPACING } from '@/constants/dashboardTheme';
import {
  addSavingsGoal,
  deleteSavingsGoal,
  updateSavingsGoalAmount,
} from '@/services/firestoreService';
import { formatINR } from '@/utils/formatters';

/**
 * Savings Goals tracker stored under users/{uid}/savingsGoals with progress bars
 * and estimated months to completion based on current period savings.
 */
export default function SavingsGoalsSection({
  uid,
  goals = [],
  currentMonthlySavings = 0,
  hideBalance,
  onToast,
}) {
  const [modalVisible, setModalVisible] = useState(false);
  const [name, setName] = useState('');
  const [targetAmount, setTargetAmount] = useState('');
  const [currentAmount, setCurrentAmount] = useState('');
  const [targetDate, setTargetDate] = useState('');
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const resetForm = () => {
    setName('');
    setTargetAmount('');
    setCurrentAmount('');
    setTargetDate('');
    setDescription('');
    setErrorMsg('');
  };

  const handleCreateGoal = async () => {
    setErrorMsg('');
    if (!name.trim()) {
      setErrorMsg('Please enter a goal name.');
      return;
    }
    const parsedTarget = Number(targetAmount.replace(/[^0-9.]/g, '')) || 0;
    const parsedCurrent = Number(currentAmount.replace(/[^0-9.]/g, '')) || 0;
    if (!parsedTarget || parsedTarget <= 0) {
      setErrorMsg('Please enter a valid target amount in ₹.');
      return;
    }
    if (!uid) return;

    setSaving(true);
    try {
      await addSavingsGoal(uid, {
        name,
        targetAmount: parsedTarget,
        currentAmount: parsedCurrent,
        targetDate,
        description,
      });
      setModalVisible(false);
      resetForm();
      onToast?.(`Goal "${name.trim()}" created`);
    } catch {
      setErrorMsg('Could not save goal. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const handleAddContribution = async (goal, increment = 1000) => {
    if (!uid) return;
    try {
      const next = Math.min(goal.targetAmount, (Number(goal.currentAmount) || 0) + increment);
      await updateSavingsGoalAmount(uid, goal.id, next);
      onToast?.(`Added ${formatINR(increment)} to ${goal.name}`);
    } catch {
      onToast?.('Could not update goal progress');
    }
  };

  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <View style={styles.titleWrap}>
          <Text style={styles.title}>Savings Goals</Text>
          <Text style={styles.subtitle}>Track targets &amp; estimated completion</Text>
        </View>
        <Pressable
          onPress={() => {
            resetForm();
            setModalVisible(true);
          }}
          style={styles.addBtn}>
          <Plus size={14} color={COLORS.textOnPrimary} strokeWidth={2.4} />
          <Text style={styles.addBtnText}>New Goal</Text>
        </Pressable>
      </View>

      {goals.length === 0 ? (
        <View style={styles.emptyBox}>
          <Target size={22} color={COLORS.primary} strokeWidth={2} />
          <Text style={styles.emptyText}>
            Create a goal like Emergency Fund, Laptop, Education, or Travel.
          </Text>
        </View>
      ) : (
        <View style={styles.list}>
          {goals.map((goal) => {
            const pct =
              goal.targetAmount > 0
                ? Math.min(100, Math.round((goal.currentAmount / goal.targetAmount) * 100))
                : 0;
            const remaining = Math.max(0, goal.targetAmount - goal.currentAmount);
            const estMonths =
              remaining === 0
                ? 'Goal reached!'
                : currentMonthlySavings > 0
                  ? `~${Math.ceil(remaining / currentMonthlySavings)} mo at current savings`
                  : 'Increase monthly savings to estimate';

            return (
              <View key={goal.id} style={styles.goalCard}>
                <View style={styles.goalTopRow}>
                  <View style={styles.goalInfo}>
                    <Text style={styles.goalName}>{goal.name}</Text>
                    {!!goal.targetDate && (
                      <Text style={styles.goalDate}>Target: {goal.targetDate}</Text>
                    )}
                  </View>
                  <Pressable
                    onPress={() => deleteSavingsGoal(uid, goal.id)}
                    accessibilityLabel={`Delete ${goal.name}`}>
                    <Trash2 size={15} color={COLORS.textMuted} strokeWidth={2} />
                  </Pressable>
                </View>

                {!!goal.description && (
                  <Text style={styles.goalDesc} numberOfLines={2}>
                    {goal.description}
                  </Text>
                )}

                <View style={styles.progressHeader}>
                  <Text style={styles.progressText}>
                    {formatINR(goal.currentAmount, { hidden: hideBalance })} /{' '}
                    {formatINR(goal.targetAmount, { hidden: hideBalance })}
                  </Text>
                  <Text style={styles.pctText}>{pct}%</Text>
                </View>

                <View style={styles.track}>
                  <View style={[styles.fill, { width: `${pct}%` }]} />
                </View>

                <View style={styles.goalFooter}>
                  <Text style={styles.estText}>{estMonths}</Text>
                  {remaining > 0 && (
                    <Pressable
                      onPress={() => handleAddContribution(goal, Math.min(1000, remaining))}
                      style={styles.contribBtn}>
                      <Text style={styles.contribText}>+ ₹1,000</Text>
                    </Pressable>
                  )}
                </View>
              </View>
            );
          })}
        </View>
      )}

      <Modal
        visible={modalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setModalVisible(false)}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.backdrop}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setModalVisible(false)} />
          <View style={styles.sheet}>
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>Create Savings Goal</Text>
              <Pressable onPress={() => setModalVisible(false)} style={styles.closeBtn}>
                <X size={18} color={COLORS.textSecondary} />
              </Pressable>
            </View>

            <ScrollView
              style={styles.scroll}
              contentContainerStyle={styles.formBody}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}>
              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>Goal Name *</Text>
                <TextInput
                  value={name}
                  onChangeText={setName}
                  placeholder="e.g. Emergency Fund, Buy a Laptop"
                  placeholderTextColor={COLORS.textMuted}
                  style={styles.input}
                />
              </View>

              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>Target Amount (₹) *</Text>
                <TextInput
                  value={targetAmount}
                  onChangeText={setTargetAmount}
                  keyboardType="numeric"
                  placeholder="e.g. 60000"
                  placeholderTextColor={COLORS.textMuted}
                  style={styles.input}
                />
              </View>

              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>Current Saved Amount (₹)</Text>
                <TextInput
                  value={currentAmount}
                  onChangeText={setCurrentAmount}
                  keyboardType="numeric"
                  placeholder="e.g. 10000"
                  placeholderTextColor={COLORS.textMuted}
                  style={styles.input}
                />
              </View>

              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>Target Date</Text>
                <TextInput
                  value={targetDate}
                  onChangeText={setTargetDate}
                  placeholder="e.g. 30 Jun 2027"
                  placeholderTextColor={COLORS.textMuted}
                  style={styles.input}
                />
              </View>

              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>Description</Text>
                <TextInput
                  value={description}
                  onChangeText={setDescription}
                  placeholder="Optional goal note"
                  placeholderTextColor={COLORS.textMuted}
                  style={styles.input}
                />
              </View>

              {!!errorMsg && <Text style={styles.errorText}>{errorMsg}</Text>}

              <View style={styles.btnRow}>
                <Pressable onPress={() => setModalVisible(false)} style={styles.cancelBtn}>
                  <Text style={styles.cancelText}>Cancel</Text>
                </Pressable>
                <Pressable onPress={handleCreateGoal} disabled={saving} style={styles.saveBtn}>
                  {saving ? (
                    <ActivityIndicator color={COLORS.textOnPrimary} />
                  ) : (
                    <Text style={styles.saveText}>Save Goal</Text>
                  )}
                </Pressable>
              </View>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>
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
    alignItems: 'center',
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
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.primary,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: RADIUS.pill,
  },
  addBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textOnPrimary,
  },
  emptyBox: {
    backgroundColor: COLORS.background,
    borderRadius: RADIUS.md,
    padding: SPACING.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    gap: SPACING.xs,
  },
  emptyText: {
    fontSize: 12,
    color: COLORS.textMuted,
    textAlign: 'center',
    lineHeight: 18,
  },
  list: {
    gap: SPACING.sm,
  },
  goalCard: {
    backgroundColor: COLORS.background,
    borderRadius: RADIUS.lg,
    padding: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 6,
  },
  goalTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  goalInfo: {
    flex: 1,
  },
  goalName: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  goalDate: {
    fontSize: 11,
    color: COLORS.textMuted,
    marginTop: 1,
  },
  goalDesc: {
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  progressHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 2,
  },
  progressText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  pctText: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.primaryDark,
  },
  track: {
    height: 7,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.surfaceMuted,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.primary,
  },
  goalFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 4,
  },
  estText: {
    fontSize: 11,
    color: COLORS.primaryDark,
    fontWeight: '600',
    flex: 1,
    paddingRight: SPACING.sm,
  },
  contribBtn: {
    backgroundColor: COLORS.primaryLight,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADIUS.pill,
  },
  contribText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.primaryDark,
  },
  backdrop: {
    flex: 1,
    backgroundColor: COLORS.overlay,
    justifyContent: 'center',
    alignItems: 'center',
    padding: SPACING.lg,
  },
  sheet: {
    width: '100%',
    maxWidth: 440,
    maxHeight: '90%',
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.xl,
    padding: SPACING.xl,
    gap: SPACING.md,
  },
  sheetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sheetTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scroll: {
    flexGrow: 0,
  },
  formBody: {
    gap: SPACING.md,
  },
  fieldGroup: {
    gap: 5,
  },
  fieldLabel: {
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
    paddingVertical: 10,
    fontSize: 14,
    color: COLORS.textPrimary,
  },
  errorText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.expense,
  },
  btnRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
    marginTop: 4,
  },
  cancelBtn: {
    flex: 1,
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: RADIUS.md,
    paddingVertical: 12,
    alignItems: 'center',
  },
  cancelText: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  saveBtn: {
    flex: 1,
    backgroundColor: COLORS.primary,
    borderRadius: RADIUS.md,
    paddingVertical: 12,
    alignItems: 'center',
  },
  saveText: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textOnPrimary,
  },
});
