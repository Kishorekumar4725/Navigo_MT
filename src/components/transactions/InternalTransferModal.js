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
import {
  ArrowLeft,
  ArrowLeftRight,
  ArrowRight,
  Check,
  ChevronDown,
  ShieldCheck,
  X,
} from 'lucide-react-native';

import { COLORS, RADIUS, SHADOWS, SPACING } from '@/constants/dashboardTheme';
import { executeInternalTransfer, revertUserTransaction } from '@/services/firestoreService';
import { formatINR } from '@/utils/formatters';

function getTodayDisplayDate() {
  return new Date().toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function getYesterdayDisplayDate() {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

/**
 * Dedicated Internal Transfer modal with From/To account dropdowns,
 * balance validation, confirmation step, and atomic Firestore runTransaction.
 */
export default function InternalTransferModal({
  visible,
  uid,
  accounts = [],
  onClose,
  onSuccess,
}) {
  const [step, setStep] = useState('form'); // 'form' | 'confirm'
  const [fromAccountId, setFromAccountId] = useState('');
  const [toAccountId, setToAccountId] = useState('');
  const [openDropdown, setOpenDropdown] = useState(null); // 'from' | 'to' | null
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(getTodayDisplayDate());
  const [description, setDescription] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const isSubmittingRef = useRef(false);

  useEffect(() => {
    if (visible) {
      setStep('form');
      setFromAccountId(accounts[0]?.id || '');
      setToAccountId(accounts[1]?.id || '');
      setOpenDropdown(null);
      setAmount('');
      setDate(getTodayDisplayDate());
      setDescription('');
      setErrorMsg('');
      setSubmitting(false);
      isSubmittingRef.current = false;
    }
  }, [visible, accounts]);

  const fromAccount = accounts.find((acc) => acc.id === fromAccountId) || null;
  const toAccount = accounts.find((acc) => acc.id === toAccountId) || null;
  const parsedAmount = Number(amount.replace(/[^0-9.]/g, '')) || 0;

  const handleSelectFrom = (accId) => {
    setFromAccountId(accId);
    if (accId === toAccountId) {
      const alternate = accounts.find((acc) => acc.id !== accId);
      setToAccountId(alternate?.id || '');
    }
    setOpenDropdown(null);
    if (errorMsg) setErrorMsg('');
  };

  const handleSelectTo = (accId) => {
    if (accId === fromAccountId) {
      setErrorMsg('Source and destination accounts cannot be the same.');
      return;
    }
    setToAccountId(accId);
    setOpenDropdown(null);
    if (errorMsg) setErrorMsg('');
  };

  const handleContinueToConfirm = () => {
    setErrorMsg('');

    if (accounts.length < 2) {
      setErrorMsg('You need at least two accounts to make an internal transfer.');
      return;
    }
    if (!fromAccount || !toAccount) {
      setErrorMsg('Please select both From and To accounts.');
      return;
    }
    if (fromAccount.id === toAccount.id) {
      setErrorMsg('Source and destination accounts must be different.');
      return;
    }
    if (!parsedAmount || parsedAmount <= 0) {
      setErrorMsg('Please enter a valid transfer amount in ₹.');
      return;
    }
    if (parsedAmount > (Number(fromAccount.balance) || 0)) {
      setErrorMsg(
        `Insufficient balance in ${fromAccount.name} (Available: ${formatINR(fromAccount.balance)}).`
      );
      return;
    }
    if (!date.trim()) {
      setErrorMsg('Please enter a transfer date.');
      return;
    }

    setOpenDropdown(null);
    setStep('confirm');
  };

  const handleConfirmTransfer = async () => {
    if (isSubmittingRef.current) return;
    isSubmittingRef.current = true;
    setSubmitting(true);
    setErrorMsg('');

    try {
      const prevFromBalance = Number(fromAccount.balance) || 0;
      const prevToBalance = Number(toAccount.balance) || 0;
      const txId = await executeInternalTransfer(uid, {
        fromAccountId: fromAccount.id,
        toAccountId: toAccount.id,
        amount: parsedAmount,
        date: date.trim(),
        description: description.trim(),
      });
      onSuccess?.(
        `Transferred ${formatINR(parsedAmount)} from ${fromAccount.name} to ${toAccount.name}`,
        () =>
          revertUserTransaction(uid, txId, [
            { id: fromAccount.id, balance: prevFromBalance },
            { id: toAccount.id, balance: prevToBalance },
          ])
      );
      onClose();
    } catch (error) {
      setErrorMsg(error?.message || 'Transfer failed. Please try again.');
      setStep('form');
    } finally {
      setSubmitting(false);
      isSubmittingRef.current = false;
    }
  };

  const renderDropdownList = (kind) => {
    const selectedId = kind === 'from' ? fromAccountId : toAccountId;
    const blockedId = kind === 'from' ? null : fromAccountId;

    return (
      <View style={styles.dropdownMenu}>
        {accounts.map((acc) => {
          const isSelected = acc.id === selectedId;
          const isBlocked = blockedId === acc.id;
          return (
            <Pressable
              key={acc.id}
              onPress={() => (kind === 'from' ? handleSelectFrom(acc.id) : handleSelectTo(acc.id))}
              disabled={isBlocked}
              style={[
                styles.dropdownItem,
                isSelected && styles.dropdownItemSelected,
                isBlocked && styles.dropdownItemDisabled,
              ]}>
              <View style={styles.dropdownItemTextWrap}>
                <Text
                  style={[
                    styles.dropdownItemName,
                    isBlocked && styles.dropdownItemNameDisabled,
                  ]}
                  numberOfLines={1}>
                  {acc.name}
                </Text>
                <Text style={styles.dropdownItemType}>
                  {acc.accountType}
                  {isBlocked ? ' • Selected as source' : ''}
                </Text>
              </View>
              <View style={styles.dropdownRight}>
                <Text style={styles.dropdownItemBalance}>{formatINR(acc.balance)}</Text>
                {isSelected && <Check size={15} color={COLORS.primary} strokeWidth={2.5} />}
              </View>
            </Pressable>
          );
        })}
      </View>
    );
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={submitting ? undefined : onClose} />

        <View style={styles.sheet}>
          <View style={styles.sheetHeader}>
            <View style={styles.headerLeft}>
              {step === 'confirm' && (
                <Pressable
                  onPress={() => setStep('form')}
                  disabled={submitting}
                  style={styles.backBtn}
                  accessibilityLabel="Edit transfer">
                  <ArrowLeft size={16} color={COLORS.textSecondary} strokeWidth={2.2} />
                </Pressable>
              )}
              <Text style={styles.sheetTitle}>
                {step === 'confirm' ? 'Confirm Transfer' : 'Internal Transfer'}
              </Text>
            </View>
            <Pressable
              onPress={onClose}
              disabled={submitting}
              style={styles.closeBtn}
              accessibilityLabel="Close">
              <X size={18} color={COLORS.textSecondary} strokeWidth={2.2} />
            </Pressable>
          </View>

          {step === 'form' ? (
            <ScrollView
              style={styles.scroll}
              contentContainerStyle={styles.formBody}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}>
              {/* From Account Dropdown */}
              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>From Account</Text>
                <Pressable
                  onPress={() => setOpenDropdown((prev) => (prev === 'from' ? null : 'from'))}
                  style={styles.dropdownTrigger}>
                  <View style={styles.dropdownTriggerText}>
                    <Text style={styles.triggerName} numberOfLines={1}>
                      {fromAccount ? fromAccount.name : 'Select source account'}
                    </Text>
                    {fromAccount && (
                      <Text style={styles.triggerBalance}>
                        Available: {formatINR(fromAccount.balance)}
                      </Text>
                    )}
                  </View>
                  <ChevronDown size={18} color={COLORS.textMuted} strokeWidth={2.2} />
                </Pressable>
                {openDropdown === 'from' && renderDropdownList('from')}
              </View>

              {/* To Account Dropdown */}
              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>To Account</Text>
                <Pressable
                  onPress={() => setOpenDropdown((prev) => (prev === 'to' ? null : 'to'))}
                  style={styles.dropdownTrigger}>
                  <View style={styles.dropdownTriggerText}>
                    <Text style={styles.triggerName} numberOfLines={1}>
                      {toAccount ? toAccount.name : 'Select destination account'}
                    </Text>
                    {toAccount && (
                      <Text style={styles.triggerBalance}>
                        Balance: {formatINR(toAccount.balance)}
                      </Text>
                    )}
                  </View>
                  <ChevronDown size={18} color={COLORS.textMuted} strokeWidth={2.2} />
                </Pressable>
                {openDropdown === 'to' && renderDropdownList('to')}
              </View>

              {/* Transfer Amount */}
              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>Transfer Amount (₹)</Text>
                <TextInput
                  value={amount}
                  onChangeText={(text) => {
                    setAmount(text);
                    if (errorMsg) setErrorMsg('');
                  }}
                  placeholder="e.g. 1000"
                  placeholderTextColor={COLORS.textMuted}
                  keyboardType="numeric"
                  style={styles.input}
                />
              </View>

              {/* Transfer Date */}
              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>Transfer Date</Text>
                <View style={styles.chipRow}>
                  {[
                    { label: 'Today', value: getTodayDisplayDate() },
                    { label: 'Yesterday', value: getYesterdayDisplayDate() },
                  ].map((opt) => {
                    const active = date === opt.value;
                    return (
                      <Pressable
                        key={opt.label}
                        onPress={() => setDate(opt.value)}
                        style={[styles.chip, active && styles.chipActive]}>
                        <Text style={[styles.chipText, active && styles.chipTextActive]}>
                          {opt.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
                <TextInput
                  value={date}
                  onChangeText={(text) => {
                    setDate(text);
                    if (errorMsg) setErrorMsg('');
                  }}
                  placeholder="e.g. 09 Dec 2026"
                  placeholderTextColor={COLORS.textMuted}
                  style={[styles.input, styles.compactInput]}
                />
              </View>

              {/* Optional Description */}
              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>Description (Optional)</Text>
                <TextInput
                  value={description}
                  onChangeText={setDescription}
                  placeholder="e.g. Monthly wallet top-up"
                  placeholderTextColor={COLORS.textMuted}
                  style={styles.input}
                />
              </View>

              {!!errorMsg && <Text style={styles.errorBanner}>{errorMsg}</Text>}

              <View style={styles.btnRow}>
                <Pressable onPress={onClose} style={styles.secondaryBtn}>
                  <Text style={styles.secondaryBtnText}>Cancel</Text>
                </Pressable>
                <Pressable
                  onPress={handleContinueToConfirm}
                  style={({ pressed }) => [
                    styles.primaryBtn,
                    styles.flexBtn,
                    pressed && styles.pressed,
                  ]}>
                  <Text style={styles.primaryBtnText}>Confirm Transfer</Text>
                  <ArrowRight size={16} color={COLORS.textOnPrimary} strokeWidth={2.3} />
                </Pressable>
              </View>
            </ScrollView>
          ) : (
            <View style={styles.confirmBody}>
              <View style={styles.confirmHero}>
                <View style={styles.confirmIconCircle}>
                  <ArrowLeftRight size={24} color={COLORS.primary} strokeWidth={2.3} />
                </View>
                <Text style={styles.confirmAmountLabel}>Transfer Amount</Text>
                <Text style={styles.confirmAmountValue}>{formatINR(parsedAmount)}</Text>
                <Text style={styles.confirmNote}>
                  Internal transfer — total net balance remains unchanged
                </Text>
              </View>

              <View style={styles.summaryCard}>
                <View style={styles.summaryRow}>
                  <Text style={styles.summaryKey}>From</Text>
                  <View style={styles.summaryValCol}>
                    <Text style={styles.summaryVal}>{fromAccount?.name}</Text>
                    <Text style={styles.summarySubVal}>
                      {formatINR(fromAccount?.balance)} →{' '}
                      {formatINR((Number(fromAccount?.balance) || 0) - parsedAmount)}
                    </Text>
                  </View>
                </View>

                <View style={styles.divider} />

                <View style={styles.summaryRow}>
                  <Text style={styles.summaryKey}>To</Text>
                  <View style={styles.summaryValCol}>
                    <Text style={styles.summaryVal}>{toAccount?.name}</Text>
                    <Text style={styles.summarySubVal}>
                      {formatINR(toAccount?.balance)} →{' '}
                      {formatINR((Number(toAccount?.balance) || 0) + parsedAmount)}
                    </Text>
                  </View>
                </View>

                <View style={styles.divider} />

                <View style={styles.summaryRow}>
                  <Text style={styles.summaryKey}>Date</Text>
                  <Text style={styles.summaryVal}>{date}</Text>
                </View>

                {!!description.trim() && (
                  <>
                    <View style={styles.divider} />
                    <View style={styles.summaryRow}>
                      <Text style={styles.summaryKey}>Note</Text>
                      <Text style={styles.summaryVal} numberOfLines={2}>
                        {description.trim()}
                      </Text>
                    </View>
                  </>
                )}
              </View>

              {!!errorMsg && <Text style={styles.errorBanner}>{errorMsg}</Text>}

              <View style={styles.btnRow}>
                <Pressable
                  onPress={() => setStep('form')}
                  disabled={submitting}
                  style={styles.secondaryBtn}>
                  <Text style={styles.secondaryBtnText}>Edit</Text>
                </Pressable>
                <Pressable
                  onPress={handleConfirmTransfer}
                  disabled={submitting}
                  style={({ pressed }) => [
                    styles.primaryBtn,
                    styles.flexBtn,
                    pressed && styles.pressed,
                    submitting && styles.disabledBtn,
                  ]}>
                  {submitting ? (
                    <ActivityIndicator color={COLORS.textOnPrimary} />
                  ) : (
                    <>
                      <ShieldCheck size={16} color={COLORS.textOnPrimary} strokeWidth={2.3} />
                      <Text style={styles.primaryBtnText}>Complete Transfer</Text>
                    </>
                  )}
                </Pressable>
              </View>
            </View>
          )}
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
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  backBtn: {
    width: 32,
    height: 32,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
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
  dropdownItemDisabled: {
    opacity: 0.45,
    backgroundColor: COLORS.surfaceMuted,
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
  dropdownItemNameDisabled: {
    color: COLORS.textMuted,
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
  chipRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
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
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: COLORS.primary,
    borderRadius: RADIUS.md,
    paddingVertical: 13,
    paddingHorizontal: SPACING.md,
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
  confirmBody: {
    gap: SPACING.lg,
  },
  confirmHero: {
    alignItems: 'center',
    backgroundColor: COLORS.surfaceTint,
    borderRadius: RADIUS.lg,
    padding: SPACING.lg,
    borderWidth: 1,
    borderColor: COLORS.primarySoft,
    gap: 4,
  },
  confirmIconCircle: {
    width: 48,
    height: 48,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  confirmAmountLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textMuted,
  },
  confirmAmountValue: {
    fontSize: 28,
    fontWeight: '800',
    color: COLORS.primaryDark,
    letterSpacing: -0.5,
  },
  confirmNote: {
    fontSize: 11,
    color: COLORS.primaryDark,
    fontWeight: '500',
    textAlign: 'center',
  },
  summaryCard: {
    backgroundColor: COLORS.background,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.md,
    gap: SPACING.sm,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: SPACING.md,
  },
  summaryKey: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textMuted,
  },
  summaryValCol: {
    flex: 1,
    alignItems: 'flex-end',
  },
  summaryVal: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textPrimary,
    textAlign: 'right',
  },
  summarySubVal: {
    fontSize: 11,
    color: COLORS.primaryDark,
    fontWeight: '600',
    marginTop: 2,
  },
  divider: {
    height: 1,
    backgroundColor: COLORS.border,
  },
  pressed: {
    opacity: 0.85,
  },
  disabledBtn: {
    opacity: 0.65,
  },
});
