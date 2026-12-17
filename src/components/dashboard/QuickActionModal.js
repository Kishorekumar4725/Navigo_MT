import React, { useEffect, useState } from 'react';
import {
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
import { Bell, LogOut, User, X } from 'lucide-react-native';

import { COLORS, RADIUS, SPACING } from '@/constants/dashboardTheme';
import { formatINR } from '@/utils/formatters';

const ACTION_TITLES = {
  expense: 'Add Expense',
  income: 'Add Income',
  transfer: 'Transfer Money',
  task: 'Add Today’s Task',
  notifications: 'Notifications',
  profile: 'Navigo_MT Profile',
};

const PRIORITIES = ['High', 'Medium', 'Low'];
const DUE_DATE_OPTIONS = ['Today', 'Tomorrow', 'This Week'];
const DUE_TIME_OPTIONS = ['9:00 AM', '2:00 PM', '6:00 PM'];

/**
 * Lightweight modal for Quick Actions, Notifications, and Profile preview on the Dashboard.
 */
export default function QuickActionModal({
  mode,
  visible,
  accounts,
  notifications,
  user,
  onClose,
  onSubmitAction,
  onMarkNotificationsRead,
  onLogout,
}) {
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [selectedAccountId, setSelectedAccountId] = useState(accounts[0]?.id || '');
  const [targetAccountId, setTargetAccountId] = useState(accounts[1]?.id || accounts[0]?.id || '');
  const [priority, setPriority] = useState('Medium');
  const [dueDate, setDueDate] = useState('Today');
  const [customDueDate, setCustomDueDate] = useState('');
  const [dueTime, setDueTime] = useState('');
  const [customDueTime, setCustomDueTime] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (visible) {
      setTitle('');
      setAmount('');
      setSelectedAccountId(accounts[0]?.id || '');
      setTargetAccountId(accounts[1]?.id || accounts[0]?.id || '');
      setPriority('Medium');
      setDueDate('Today');
      setCustomDueDate('');
      setDueTime('');
      setCustomDueTime('');
      setErrorMsg('');
    }
  }, [visible, mode, accounts]);

  const handleConfirm = () => {
    if (mode === 'task') {
      if (!title.trim()) {
        setErrorMsg('Please enter a task title.');
        return;
      }
      const resolvedDueDate = customDueDate.trim() || dueDate;
      const resolvedDueTime = customDueTime.trim() || dueTime;

      if (!resolvedDueDate && !resolvedDueTime) {
        setErrorMsg('Please enter a due date or due time.');
        return;
      }

      onSubmitAction({
        mode,
        title: title.trim(),
        dueDate: resolvedDueDate,
        dueTime: resolvedDueTime,
        priority,
      });
      onClose();
      return;
    }

    const parsedAmount = Number(amount.replace(/[^0-9.]/g, ''));
    if (!parsedAmount || parsedAmount <= 0) {
      setErrorMsg('Please enter a valid amount in ₹.');
      return;
    }

    if (mode === 'transfer') {
      if (accounts.length < 2) {
        setErrorMsg('Add at least two accounts to make a transfer.');
        return;
      }
      if (selectedAccountId === targetAccountId) {
        setErrorMsg('Choose two different accounts for transfer.');
        return;
      }
      const fromAccount = accounts.find((acc) => acc.id === selectedAccountId);
      if (!fromAccount) {
        setErrorMsg('Please select a valid source account.');
        return;
      }
      if (parsedAmount > (Number(fromAccount.balance) || 0)) {
        setErrorMsg(
          `Insufficient balance in ${fromAccount.name} (Available: ${formatINR(fromAccount.balance)}).`
        );
        return;
      }
      onSubmitAction({
        mode,
        amount: parsedAmount,
        fromAccountId: selectedAccountId,
        toAccountId: targetAccountId,
      });
      onClose();
      return;
    }

    if (!selectedAccountId) {
      setErrorMsg('Please add an account first before logging a transaction.');
      return;
    }

    if (!title.trim()) {
      setErrorMsg(mode === 'income' ? 'Please enter an income source.' : 'Please enter an expense title.');
      return;
    }

    if (mode === 'expense') {
      const targetAccount = accounts.find((acc) => acc.id === selectedAccountId);
      if (!targetAccount) {
        setErrorMsg('Please select a valid account.');
        return;
      }
      if (parsedAmount > (Number(targetAccount.balance) || 0)) {
        setErrorMsg(
          `Insufficient balance in ${targetAccount.name} (Available: ${formatINR(targetAccount.balance)}).`
        );
        return;
      }
    }

    onSubmitAction({
      mode,
      title: title.trim(),
      amount: parsedAmount,
      accountId: selectedAccountId,
    });
    onClose();
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />

        <View style={styles.sheet}>
          <View style={styles.sheetHeader}>
            <Text style={styles.sheetTitle}>{ACTION_TITLES[mode] || 'Navigo_MT'}</Text>
            <Pressable onPress={onClose} style={styles.closeBtn} accessibilityLabel="Close modal">
              <X size={18} color={COLORS.textSecondary} strokeWidth={2.2} />
            </Pressable>
          </View>

          {mode === 'notifications' && (
            <View style={styles.infoBody}>
              <ScrollView style={styles.notifScroll} showsVerticalScrollIndicator={false}>
                {notifications.length === 0 ? (
                  <View style={styles.emptyNotifCard}>
                    <Text style={styles.emptyNotifText}>
                      You&apos;re all caught up — no pending alerts.
                    </Text>
                  </View>
                ) : (
                  notifications.map((item) => (
                    <View
                      key={item.id}
                      style={[styles.notifCard, item.unread && styles.notifCardUnread]}>
                      <View style={styles.notifTopRow}>
                        <View style={styles.notifIconRow}>
                          <Bell size={14} color={COLORS.primary} strokeWidth={2.2} />
                          <Text style={styles.notifTitle}>{item.title}</Text>
                        </View>
                        <Text style={styles.notifTime}>{item.time}</Text>
                      </View>
                      <Text style={styles.notifMessage}>{item.message}</Text>
                    </View>
                  ))
                )}
              </ScrollView>
              {notifications.length > 0 ? (
                <Pressable onPress={onMarkNotificationsRead} style={styles.primaryBtn}>
                  <Text style={styles.primaryBtnText}>Mark all as read</Text>
                </Pressable>
              ) : (
                <Pressable onPress={onClose} style={styles.primaryBtn}>
                  <Text style={styles.primaryBtnText}>Close</Text>
                </Pressable>
              )}
            </View>
          )}

          {mode === 'profile' && (
            <View style={styles.infoBody}>
              <View style={styles.profileCard}>
                <View style={styles.profileAvatar}>
                  <User size={24} color={COLORS.primaryDark} strokeWidth={2.2} />
                </View>
                <View style={styles.profileMeta}>
                  <Text style={styles.profileName}>{user.name}</Text>
                  <Text style={styles.profileEmail}>{user.email}</Text>
                </View>
              </View>
              <View style={styles.btnRow}>
                <Pressable
                  onPress={onLogout}
                  accessibilityRole="button"
                  accessibilityLabel="Logout"
                  style={({ pressed }) => [styles.logoutBtn, pressed && styles.pressed]}>
                  <LogOut size={16} color={COLORS.expense} strokeWidth={2.2} />
                  <Text style={styles.logoutBtnText}>Logout</Text>
                </Pressable>
                <Pressable onPress={onClose} style={[styles.primaryBtn, styles.flexBtn]}>
                  <Text style={styles.primaryBtnText}>Done</Text>
                </Pressable>
              </View>
            </View>
          )}

          {['expense', 'income', 'transfer', 'task'].includes(mode) && (
            <ScrollView
              style={styles.formScroll}
              contentContainerStyle={styles.formBody}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}>
              {mode !== 'transfer' && (
                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>
                    {mode === 'task' ? 'Task Title' : mode === 'income' ? 'Income Source' : 'Title'}
                  </Text>
                  <TextInput
                    value={title}
                    onChangeText={(text) => {
                      setTitle(text);
                      if (errorMsg) setErrorMsg('');
                    }}
                    placeholder={
                      mode === 'task'
                        ? 'e.g. Pay broadband bill'
                        : mode === 'income'
                          ? 'e.g. Freelance bonus'
                          : 'e.g. BigBasket groceries'
                    }
                    placeholderTextColor={COLORS.textMuted}
                    style={styles.input}
                  />
                </View>
              )}

              {mode !== 'task' && (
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
              )}

              {mode !== 'task' && (
                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>
                    {mode === 'transfer' ? 'From Account' : 'Select Account'}
                  </Text>
                  <View style={styles.chipRow}>
                    {accounts.map((acc) => {
                      const active = acc.id === selectedAccountId;
                      return (
                        <Pressable
                          key={acc.id}
                          onPress={() => setSelectedAccountId(acc.id)}
                          style={[styles.chip, active && styles.chipActive]}>
                          <Text style={[styles.chipText, active && styles.chipTextActive]}>
                            {acc.name}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
              )}

              {mode === 'transfer' && (
                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>To Account</Text>
                  <View style={styles.chipRow}>
                    {accounts.map((acc) => {
                      const active = acc.id === targetAccountId;
                      return (
                        <Pressable
                          key={acc.id}
                          onPress={() => setTargetAccountId(acc.id)}
                          style={[styles.chip, active && styles.chipActive]}>
                          <Text style={[styles.chipText, active && styles.chipTextActive]}>
                            {acc.name}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
              )}

              {mode === 'task' && (
                <>
                  <View style={styles.fieldGroup}>
                    <Text style={styles.fieldLabel}>Due Date (optional if time set)</Text>
                    <View style={styles.chipRow}>
                      {DUE_DATE_OPTIONS.map((option) => {
                        const active = dueDate === option && !customDueDate.trim();
                        return (
                          <Pressable
                            key={option}
                            onPress={() => {
                              setDueDate((prev) => (prev === option && !customDueDate.trim() ? '' : option));
                              setCustomDueDate('');
                              if (errorMsg) setErrorMsg('');
                            }}
                            style={[styles.chip, active && styles.chipActive]}>
                            <Text style={[styles.chipText, active && styles.chipTextActive]}>
                              {option}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>
                    <TextInput
                      value={customDueDate}
                      onChangeText={(text) => {
                        setCustomDueDate(text);
                        if (text.trim()) setDueDate('');
                        if (errorMsg) setErrorMsg('');
                      }}
                      placeholder="Or enter date (e.g. 15 Dec)"
                      placeholderTextColor={COLORS.textMuted}
                      style={[styles.input, styles.compactInput]}
                    />
                  </View>

                  <View style={styles.fieldGroup}>
                    <Text style={styles.fieldLabel}>Due Time (optional if date set)</Text>
                    <View style={styles.chipRow}>
                      {DUE_TIME_OPTIONS.map((option) => {
                        const active = dueTime === option && !customDueTime.trim();
                        return (
                          <Pressable
                            key={option}
                            onPress={() => {
                              setDueTime((prev) => (prev === option && !customDueTime.trim() ? '' : option));
                              setCustomDueTime('');
                              if (errorMsg) setErrorMsg('');
                            }}
                            style={[styles.chip, active && styles.chipActive]}>
                            <Text style={[styles.chipText, active && styles.chipTextActive]}>
                              {option}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>
                    <TextInput
                      value={customDueTime}
                      onChangeText={(text) => {
                        setCustomDueTime(text);
                        if (text.trim()) setDueTime('');
                        if (errorMsg) setErrorMsg('');
                      }}
                      placeholder="Or enter time (e.g. 4:30 PM)"
                      placeholderTextColor={COLORS.textMuted}
                      style={[styles.input, styles.compactInput]}
                    />
                  </View>

                  <View style={styles.fieldGroup}>
                    <Text style={styles.fieldLabel}>Priority</Text>
                    <View style={styles.chipRow}>
                      {PRIORITIES.map((item) => {
                        const active = item === priority;
                        return (
                          <Pressable
                            key={item}
                            onPress={() => setPriority(item)}
                            style={[styles.chip, active && styles.chipActive]}>
                            <Text style={[styles.chipText, active && styles.chipTextActive]}>
                              {item}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  </View>
                </>
              )}

              {!!errorMsg && <Text style={styles.errorText}>{errorMsg}</Text>}

              <View style={styles.btnRow}>
                <Pressable onPress={onClose} style={styles.secondaryBtn}>
                  <Text style={styles.secondaryBtnText}>Cancel</Text>
                </Pressable>
                <Pressable onPress={handleConfirm} style={[styles.primaryBtn, styles.flexBtn]}>
                  <Text style={styles.primaryBtnText}>Save</Text>
                </Pressable>
              </View>
            </ScrollView>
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
    maxWidth: 440,
    maxHeight: '90%',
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
    marginBottom: SPACING.lg,
  },
  sheetTitle: {
    fontSize: 18,
    fontWeight: '700',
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
  formScroll: {
    flexGrow: 0,
  },
  formBody: {
    gap: SPACING.md,
  },
  infoBody: {
    gap: SPACING.md,
  },
  fieldGroup: {
    gap: 6,
  },
  fieldLabel: {
    fontSize: 13,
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
    fontSize: 15,
    color: COLORS.textPrimary,
  },
  compactInput: {
    marginTop: 2,
    paddingVertical: 9,
    fontSize: 13,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.sm,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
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
  },
  errorText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.expense,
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
    paddingHorizontal: SPACING.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textOnPrimary,
  },
  secondaryBtn: {
    flex: 1,
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: RADIUS.md,
    paddingVertical: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryBtnText: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  notifScroll: {
    maxHeight: 240,
  },
  notifCard: {
    padding: SPACING.md,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: SPACING.sm,
  },
  notifCardUnread: {
    backgroundColor: COLORS.surfaceTint,
    borderColor: COLORS.primarySoft,
  },
  notifTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  notifIconRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  notifTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  notifTime: {
    fontSize: 11,
    color: COLORS.textMuted,
  },
  notifMessage: {
    fontSize: 13,
    color: COLORS.textSecondary,
    lineHeight: 18,
  },
  profileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    backgroundColor: COLORS.surfaceTint,
    padding: SPACING.md,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.primarySoft,
  },
  profileAvatar: {
    width: 48,
    height: 48,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileMeta: {
    flex: 1,
  },
  profileName: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  profileEmail: {
    fontSize: 13,
    color: COLORS.textMuted,
    marginTop: 2,
  },
  logoutBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: COLORS.expenseBg,
    borderRadius: RADIUS.md,
    paddingVertical: 13,
    paddingHorizontal: SPACING.md,
  },
  logoutBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.expense,
  },
  pressed: {
    opacity: 0.85,
  },
  emptyNotifCard: {
    padding: SPACING.lg,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
  },
  emptyNotifText: {
    fontSize: 13,
    color: COLORS.textMuted,
  },
});
