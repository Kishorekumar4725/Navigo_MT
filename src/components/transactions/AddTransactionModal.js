import React, { useEffect, useRef, useState } from 'react';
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
import { Check, ChevronDown, X } from 'lucide-react-native';

import { COLORS, RADIUS, SHADOWS, SPACING } from '@/constants/dashboardTheme';
import {
  executeIncomeOrExpenseTransaction,
  revertUserTransaction,
} from '@/services/firestoreService';
import { formatINR } from '@/utils/formatters';

const INCOME_CATEGORIES = ['Salary', 'Freelance', 'Business', 'Investment', 'Other'];
const EXPENSE_CATEGORIES = [
  'Groceries',
  'Dining',
  'Transport',
  'Utilities',
  'Shopping',
  'Health',
  'Other',
];

function getTodayLabel() {
  return new Date().toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

/**
 * Modal for recording Income or Expense transactions atomically in Firestore.
 */
export default function AddTransactionModal({
  visible,
  type = 'expense', // 'income' | 'expense'
  uid,
  accounts = [],
  onClose,
  onSuccess,
}) {
  const isIncome = type === 'income';
  const categories = isIncome ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;

  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState(categories[0]);
  const [accountId, setAccountId] = useState('');
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [date, setDate] = useState(getTodayLabel());
  const [description, setDescription] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const isSubmittingRef = useRef(false);

  useEffect(() => {
    if (visible) {
      setTitle('');
      setAmount('');
      setCategory(isIncome ? INCOME_CATEGORIES[0] : EXPENSE_CATEGORIES[0]);
      setAccountId(accounts[0]?.id || '');
      setDropdownOpen(false);
      setDate(getTodayLabel());
      setDescription('');
      setErrorMsg('');
      setSubmitting(false);
      isSubmittingRef.current = false;
    }
  }, [visible, isIncome, accounts]);

  const selectedAccount = accounts.find((acc) => acc.id === accountId) || null;

  const handleSave = async () => {
    if (isSubmittingRef.current) return;
    setErrorMsg('');

    if (!title.trim()) {
      setErrorMsg(isIncome ? 'Please enter an income title.' : 'Please enter an expense title.');
      return;
    }
    if (!selectedAccount) {
      setErrorMsg('Please add an account first before recording a transaction.');
      return;
    }

    const parsedAmount = Number(amount.replace(/[^0-9.]/g, '')) || 0;
    if (!parsedAmount || parsedAmount <= 0) {
      setErrorMsg('Please enter a valid amount in ₹.');
      return;
    }

    if (!isIncome && parsedAmount > (Number(selectedAccount.balance) || 0)) {
      setErrorMsg(
        `Insufficient balance in ${selectedAccount.name} (Available: ${formatINR(selectedAccount.balance)}).`
      );
      return;
    }

    isSubmittingRef.current = true;
    setSubmitting(true);
    try {
      const prevBalance = Number(selectedAccount.balance) || 0;
      const txId = await executeIncomeOrExpenseTransaction(uid, {
        title: title.trim(),
        amount: parsedAmount,
        type,
        category,
        accountId: selectedAccount.id,
        date: date.trim(),
        description: description.trim(),
      });
      onSuccess?.(
        `${isIncome ? 'Income' : 'Expense'} ${formatINR(parsedAmount)} recorded`,
        () =>
          revertUserTransaction(uid, txId, [
            { id: selectedAccount.id, balance: prevBalance },
          ])
      );
      onClose();
    } catch (error) {
      setErrorMsg(error?.message || 'Could not save transaction. Please try again.');
    } finally {
      setSubmitting(false);
      isSubmittingRef.current = false;
    }
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={submitting ? undefined : onClose} />

        <View style={styles.sheet}>
          <View style={styles.sheetHeader}>
            <Text style={styles.sheetTitle}>{isIncome ? 'Add Income' : 'Add Expense'}</Text>
            <Pressable
              onPress={onClose}
              disabled={submitting}
              style={styles.closeBtn}
              accessibilityLabel="Close">
              <X size={18} color={COLORS.textSecondary} strokeWidth={2.2} />
            </Pressable>
          </View>

          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.formBody}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}>
            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>
                {isIncome ? 'Income Title' : 'Expense Title'}
              </Text>
              <TextInput
                value={title}
                onChangeText={(text) => {
                  setTitle(text);
                  if (errorMsg) setErrorMsg('');
                }}
                placeholder={isIncome ? 'e.g. Monthly Salary' : 'e.g. Grocery Shopping'}
                placeholderTextColor={COLORS.textMuted}
                style={styles.input}
              />
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>Amount (₹)</Text>
              <TextInput
                value={amount}
                onChangeText={(text) => {
                  setAmount(text);
                  if (errorMsg) setErrorMsg('');
                }}
                placeholder="e.g. 1500"
                placeholderTextColor={COLORS.textMuted}
                keyboardType="numeric"
                style={styles.input}
              />
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>Account</Text>
              <Pressable
                onPress={() => setDropdownOpen((prev) => !prev)}
                style={styles.dropdownTrigger}>
                <View style={styles.dropdownTriggerText}>
                  <Text style={styles.triggerName} numberOfLines={1}>
                    {selectedAccount ? selectedAccount.name : 'No accounts available'}
                  </Text>
                  {selectedAccount && (
                    <Text style={styles.triggerBalance}>
                      Balance: {formatINR(selectedAccount.balance)}
                    </Text>
                  )}
                </View>
                <ChevronDown size={18} color={COLORS.textMuted} strokeWidth={2.2} />
              </Pressable>

              {dropdownOpen && accounts.length > 0 && (
                <View style={styles.dropdownMenu}>
                  {accounts.map((acc) => {
                    const isSelected = acc.id === accountId;
                    return (
                      <Pressable
                        key={acc.id}
                        onPress={() => {
                          setAccountId(acc.id);
                          setDropdownOpen(false);
                          if (errorMsg) setErrorMsg('');
                        }}
                        style={[
                          styles.dropdownItem,
                          isSelected && styles.dropdownItemSelected,
                        ]}>
                        <View style={styles.dropdownItemTextWrap}>
                          <Text style={styles.dropdownItemName} numberOfLines={1}>
                            {acc.name}
                          </Text>
                          <Text style={styles.dropdownItemType}>{acc.accountType}</Text>
                        </View>
                        <View style={styles.dropdownRight}>
                          <Text style={styles.dropdownItemBalance}>{formatINR(acc.balance)}</Text>
                          {isSelected && <Check size={15} color={COLORS.primary} strokeWidth={2.5} />}
                        </View>
                      </Pressable>
                    );
                  })}
                </View>
              )}
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>Category</Text>
              <View style={styles.chipRow}>
                {categories.map((cat) => {
                  const active = category === cat;
                  return (
                    <Pressable
                      key={cat}
                      onPress={() => setCategory(cat)}
                      style={[styles.chip, active && styles.chipActive]}>
                      <Text style={[styles.chipText, active && styles.chipTextActive]}>{cat}</Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>Date</Text>
              <TextInput
                value={date}
                onChangeText={setDate}
                placeholder="e.g. 09 Dec 2026"
                placeholderTextColor={COLORS.textMuted}
                style={[styles.input, styles.compactInput]}
              />
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>Description (Optional)</Text>
              <TextInput
                value={description}
                onChangeText={setDescription}
                placeholder="Add an optional note"
                placeholderTextColor={COLORS.textMuted}
                style={styles.input}
              />
            </View>

            {!!errorMsg && <Text style={styles.errorBanner}>{errorMsg}</Text>}

            <View style={styles.btnRow}>
              <Pressable onPress={onClose} disabled={submitting} style={styles.secondaryBtn}>
                <Text style={styles.secondaryBtnText}>Cancel</Text>
              </Pressable>
              <Pressable
                onPress={handleSave}
                disabled={submitting}
                style={[
                  styles.primaryBtn,
                  styles.flexBtn,
                  submitting && styles.disabledBtn,
                ]}>
                {submitting ? (
                  <ActivityIndicator color={COLORS.textOnPrimary} />
                ) : (
                  <Text style={styles.primaryBtnText}>
                    {isIncome ? 'Save Income' : 'Save Expense'}
                  </Text>
                )}
              </Pressable>
            </View>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: COLORS.overlay,
    justifyContent: 'center',
    alignItems: 'center',
    padding: SPACING.lg,
  },
  sheet: {
    width: '100%',
    maxWidth: 460,
    maxHeight: '92%',
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.xl,
    padding: SPACING.xl,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: SPACING.md,
  },
  sheetTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  closeBtn: {
    width: 34,
    height: 34,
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
    gap: 6,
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
    paddingVertical: 11,
    fontSize: 14,
    color: COLORS.textPrimary,
  },
  compactInput: {
    paddingVertical: 9,
    fontSize: 13,
  },
  dropdownTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: RADIUS.md,
    paddingHorizontal: SPACING.md,
    paddingVertical: 11,
  },
  dropdownTriggerText: {
    flex: 1,
    paddingRight: SPACING.sm,
  },
  triggerName: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  triggerBalance: {
    fontSize: 12,
    color: COLORS.primaryDark,
    fontWeight: '600',
    marginTop: 1,
  },
  dropdownMenu: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    overflow: 'hidden',
    ...SHADOWS.card,
  },
  dropdownItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.md,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  dropdownItemSelected: {
    backgroundColor: COLORS.surfaceTint,
  },
  dropdownItemTextWrap: {
    flex: 1,
    paddingRight: SPACING.sm,
  },
  dropdownItemName: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  dropdownItemType: {
    fontSize: 11,
    color: COLORS.textMuted,
    marginTop: 1,
  },
  dropdownRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  dropdownItemBalance: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.primaryDark,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.sm,
  },
  chip: {
    paddingHorizontal: 11,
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
  errorBanner: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.expense,
    backgroundColor: COLORS.expenseBg,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    borderRadius: RADIUS.sm,
  },
  btnRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
    marginTop: SPACING.xs,
  },
  flexBtn: {
    flex: 1,
  },
  primaryBtn: {
    backgroundColor: COLORS.primary,
    borderRadius: RADIUS.md,
    paddingVertical: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textOnPrimary,
  },
  secondaryBtn: {
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: RADIUS.md,
    paddingVertical: 13,
    paddingHorizontal: SPACING.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryBtnText: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  disabledBtn: {
    opacity: 0.65,
  },
});
