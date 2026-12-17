import React, { useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { AlertTriangle, Plus, Trash2, X } from 'lucide-react-native';

import { COLORS, RADIUS, SHADOWS, SPACING } from '@/constants/dashboardTheme';
import { deleteCategoryBudget, saveCategoryBudget } from '@/services/firestoreService';
import { EXPENSE_CATEGORIES } from '@/utils/analyticsEngine';
import { formatINR } from '@/utils/formatters';

/**
 * Category-wise monthly Budget Management with 80% warning and 100% exceeded alerts.
 */
export default function BudgetManagerSection({
  uid,
  budgets = [],
  categories = [],
  hideBalance,
  onToast,
}) {
  const [modalVisible, setModalVisible] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState(EXPENSE_CATEGORIES[0]);
  const [limitInput, setLimitInput] = useState('');
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const spendMap = new Map(categories.map((c) => [c.category, c.totalAmount]));

  const handleSave = async () => {
    setErrorMsg('');
    const parsedLimit = Number(limitInput.replace(/[^0-9.]/g, '')) || 0;
    if (!parsedLimit || parsedLimit <= 0) {
      setErrorMsg('Please enter a valid monthly budget in ₹.');
      return;
    }
    if (!uid) return;
    setSaving(true);
    try {
      await saveCategoryBudget(uid, { category: selectedCategory, limit: parsedLimit });
      setModalVisible(false);
      setLimitInput('');
      onToast?.(`Budget set for ${selectedCategory}`);
    } catch {
      setErrorMsg('Could not save budget. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <View style={styles.titleWrap}>
          <Text style={styles.title}>Budget Management</Text>
          <Text style={styles.subtitle}>Track category limits &amp; 80% / 100% alerts</Text>
        </View>
        <Pressable
          onPress={() => {
            setErrorMsg('');
            setLimitInput('');
            setModalVisible(true);
          }}
          style={styles.addBtn}>
          <Plus size={14} color={COLORS.textOnPrimary} strokeWidth={2.4} />
          <Text style={styles.addBtnText}>Set Budget</Text>
        </Pressable>
      </View>

      {budgets.length === 0 ? (
        <View style={styles.emptyBox}>
          <Text style={styles.emptyText}>
            No category budgets set yet. Tap Set Budget to add spending limits.
          </Text>
        </View>
      ) : (
        <View style={styles.list}>
          {budgets.map((budget) => {
            const spent = spendMap.get(budget.category) || 0;
            const remaining = budget.limit - spent;
            const pct = budget.limit > 0 ? Math.round((spent / budget.limit) * 100) : 0;
            const isExceeded = pct >= 100;
            const isWarning = pct >= 80 && pct < 100;

            return (
              <View key={budget.id} style={styles.budgetItem}>
                <View style={styles.itemTopRow}>
                  <View style={styles.itemTitleRow}>
                    <Text style={styles.itemCategory}>{budget.category}</Text>
                    {(isExceeded || isWarning) && (
                      <View
                        style={[
                          styles.alertPill,
                          isExceeded ? styles.exceededBg : styles.warnBg,
                        ]}>
                        <AlertTriangle
                          size={11}
                          color={isExceeded ? COLORS.expense : COLORS.warning}
                          strokeWidth={2.3}
                        />
                        <Text
                          style={[
                            styles.alertText,
                            { color: isExceeded ? COLORS.expense : COLORS.warning },
                          ]}>
                          {isExceeded ? 'Exceeded' : '80%+ Used'}
                        </Text>
                      </View>
                    )}
                  </View>

                  <Pressable
                    onPress={() => deleteCategoryBudget(uid, budget.id)}
                    accessibilityLabel={`Remove ${budget.category} budget`}>
                    <Trash2 size={15} color={COLORS.textMuted} strokeWidth={2} />
                  </Pressable>
                </View>

                <View style={styles.amountsRow}>
                  <Text style={styles.amountText}>
                    Spent: {formatINR(spent, { hidden: hideBalance })} /{' '}
                    {formatINR(budget.limit, { hidden: hideBalance })}
                  </Text>
                  <Text
                    style={[
                      styles.remainingText,
                      remaining < 0 ? styles.overText : styles.okText,
                    ]}>
                    {remaining >= 0
                      ? `${formatINR(remaining, { hidden: hideBalance })} left`
                      : `${formatINR(Math.abs(remaining), { hidden: hideBalance })} over`}
                  </Text>
                </View>

                <View style={styles.track}>
                  <View
                    style={[
                      styles.fill,
                      {
                        width: `${Math.min(100, pct)}%`,
                        backgroundColor: isExceeded
                          ? COLORS.expense
                          : isWarning
                            ? COLORS.warning
                            : COLORS.primary,
                      },
                    ]}
                  />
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
        <View style={styles.backdrop}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setModalVisible(false)} />
          <View style={styles.sheet}>
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>Set Category Budget</Text>
              <Pressable onPress={() => setModalVisible(false)} style={styles.closeBtn}>
                <X size={18} color={COLORS.textSecondary} />
              </Pressable>
            </View>

            <Text style={styles.fieldLabel}>Expense Category</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chipRow}>
              {EXPENSE_CATEGORIES.map((cat) => {
                const active = selectedCategory === cat;
                return (
                  <Pressable
                    key={cat}
                    onPress={() => setSelectedCategory(cat)}
                    style={[styles.chip, active && styles.chipActive]}>
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>{cat}</Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            <Text style={styles.fieldLabel}>Monthly Limit (₹)</Text>
            <TextInput
              value={limitInput}
              onChangeText={(t) => {
                setLimitInput(t);
                if (errorMsg) setErrorMsg('');
              }}
              keyboardType="numeric"
              placeholder="e.g. 5000"
              placeholderTextColor={COLORS.textMuted}
              style={styles.input}
            />

            {!!errorMsg && <Text style={styles.errorText}>{errorMsg}</Text>}

            <View style={styles.btnRow}>
              <Pressable onPress={() => setModalVisible(false)} style={styles.cancelBtn}>
                <Text style={styles.cancelText}>Cancel</Text>
              </Pressable>
              <Pressable onPress={handleSave} disabled={saving} style={styles.saveBtn}>
                {saving ? (
                  <ActivityIndicator color={COLORS.textOnPrimary} />
                ) : (
                  <Text style={styles.saveText}>Save Budget</Text>
                )}
              </Pressable>
            </View>
          </View>
        </View>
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
    padding: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  emptyText: {
    fontSize: 12,
    color: COLORS.textMuted,
    textAlign: 'center',
  },
  list: {
    gap: SPACING.sm,
  },
  budgetItem: {
    backgroundColor: COLORS.background,
    borderRadius: RADIUS.lg,
    padding: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 6,
  },
  itemTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  itemTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  itemCategory: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  alertPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: RADIUS.pill,
  },
  warnBg: {
    backgroundColor: COLORS.warningBg,
  },
  exceededBg: {
    backgroundColor: COLORS.expenseBg,
  },
  alertText: {
    fontSize: 10,
    fontWeight: '700',
  },
  amountsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  amountText: {
    fontSize: 12,
    color: COLORS.textSecondary,
    fontWeight: '500',
  },
  remainingText: {
    fontSize: 12,
    fontWeight: '700',
  },
  okText: {
    color: COLORS.income,
  },
  overText: {
    color: COLORS.expense,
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
    maxWidth: 420,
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
  fieldLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  chipRow: {
    gap: SPACING.sm,
    paddingVertical: 2,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  chipActive: {
    backgroundColor: COLORS.primaryLight,
    borderColor: COLORS.primary,
  },
  chipText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  chipTextActive: {
    color: COLORS.primaryDark,
    fontWeight: '700',
  },
  input: {
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: RADIUS.md,
    paddingHorizontal: SPACING.md,
    paddingVertical: 11,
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
