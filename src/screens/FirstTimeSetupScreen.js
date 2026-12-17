import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  ArrowLeft,
  ArrowRight,
  Banknote,
  Building2,
  Calendar,
  Check,
  Landmark,
  ListTodo,
  Plus,
  Smartphone,
  Sparkles,
  Trash2,
  Wallet,
} from 'lucide-react-native';

import { COLORS, RADIUS, SHADOWS, SPACING } from '@/constants/dashboardTheme';
import { useAuth } from '@/context/AuthContext';
import { formatINR } from '@/utils/formatters';

const ACCOUNT_TYPES = [
  { id: 'Savings', label: 'Savings', icon: Landmark },
  { id: 'Current', label: 'Current', icon: Building2 },
  { id: 'Cash Wallet', label: 'Cash Wallet', icon: Banknote },
  { id: 'UPI Wallet', label: 'UPI Wallet', icon: Smartphone },
];

const DUE_DATE_OPTIONS = ['Today', 'Tomorrow', 'This Week'];
const DUE_TIME_OPTIONS = ['9:00 AM', '2:00 PM', '6:00 PM'];
const PRIORITIES = ['High', 'Medium', 'Low'];

const PRIORITY_COLORS = {
  High: { bg: COLORS.expenseBg, text: COLORS.expense },
  Medium: { bg: COLORS.warningBg, text: COLORS.warning },
  Low: { bg: COLORS.primaryLight, text: COLORS.primaryDark },
};

/**
 * 3-step First-Time Setup shown once immediately after successful signup:
 * 1) Welcome, 2) Personal Accounts Setup, 3) Optional To-Do Setup.
 */
export default function FirstTimeSetupScreen() {
  const { user, completeOnboarding } = useAuth();

  const firstName = useMemo(() => {
    const rawName = user?.displayName?.trim() || user?.email?.split('@')[0] || 'there';
    return rawName.split(/\s+/)[0];
  }, [user]);

  const [step, setStep] = useState(1); // 1 | 2 | 3
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Step 2: Accounts state
  const [accounts, setAccounts] = useState([]);
  const [accountName, setAccountName] = useState('');
  const [accountType, setAccountType] = useState('Savings');
  const [openingBalance, setOpeningBalance] = useState('');

  // Step 3: Optional Tasks state
  const [tasks, setTasks] = useState([]);
  const [taskTitle, setTaskTitle] = useState('');
  const [dueDate, setDueDate] = useState('Today');
  const [customDueDate, setCustomDueDate] = useState('');
  const [dueTime, setDueTime] = useState('');
  const [customDueTime, setCustomDueTime] = useState('');
  const [priority, setPriority] = useState('Medium');

  const parseDraftAccount = () => {
    const trimmedName = accountName.trim();
    if (!trimmedName) {
      setErrorMsg('Please enter a bank or account name.');
      return null;
    }

    const cleanNumeric = openingBalance.replace(/[^0-9.]/g, '');
    const parsedBalance = cleanNumeric === '' ? 0 : Number(cleanNumeric);
    if (Number.isNaN(parsedBalance) || parsedBalance < 0) {
      setErrorMsg('Please enter a valid opening balance in ₹.');
      return null;
    }

    return {
      localId: `draft-acc-${Date.now()}-${Math.random()}`,
      name: trimmedName,
      accountType,
      balance: parsedBalance,
    };
  };

  const handleAddAnotherAccount = () => {
    setErrorMsg('');
    const draft = parseDraftAccount();
    if (!draft) return;

    setAccounts((prev) => [...prev, draft]);
    setAccountName('');
    setOpeningBalance('');
    setAccountType('Savings');
  };

  const handleRemoveAccount = (localId) => {
    setAccounts((prev) => prev.filter((acc) => acc.localId !== localId));
  };

  const handleAccountsContinue = () => {
    setErrorMsg('');
    const hasPendingInput = accountName.trim().length > 0 || openingBalance.trim().length > 0;

    if (hasPendingInput) {
      const draft = parseDraftAccount();
      if (!draft) return;
      setAccounts((prev) => [...prev, draft]);
      setAccountName('');
      setOpeningBalance('');
      setAccountType('Savings');
    } else if (accounts.length === 0) {
      setErrorMsg('Add at least one account or tap "Skip for Now" to add accounts later.');
      return;
    }

    setStep(3);
  };

  const handleSkipAccounts = () => {
    setErrorMsg('');
    setAccountName('');
    setOpeningBalance('');
    setStep(3);
  };

  const resolvedDueDate = customDueDate.trim() || dueDate;
  const resolvedDueTime = customDueTime.trim() || dueTime;

  const handleAddTask = () => {
    setErrorMsg('');
    if (!taskTitle.trim()) {
      setErrorMsg('Please enter a task title.');
      return;
    }
    if (!resolvedDueDate && !resolvedDueTime) {
      setErrorMsg('Please enter a due date or due time.');
      return;
    }

    const newTask = {
      localId: `draft-task-${Date.now()}-${Math.random()}`,
      title: taskTitle.trim(),
      dueDate: resolvedDueDate,
      dueTime: resolvedDueTime,
      priority,
    };

    setTasks((prev) => [...prev, newTask]);
    setTaskTitle('');
    setCustomDueDate('');
    setDueDate('Today');
    setCustomDueTime('');
    setDueTime('');
    setPriority('Medium');
  };

  const handleRemoveTask = (localId) => {
    setTasks((prev) => prev.filter((task) => task.localId !== localId));
  };

  const finishSetup = async ({ skipTasks = false } = {}) => {
    setErrorMsg('');
    let finalTasks = skipTasks ? [] : [...tasks];

    if (!skipTasks && taskTitle.trim()) {
      if (!resolvedDueDate && !resolvedDueTime) {
        setErrorMsg('Please enter a due date or due time for your task.');
        return;
      }
      finalTasks.push({
        localId: `draft-task-${Date.now()}`,
        title: taskTitle.trim(),
        dueDate: resolvedDueDate,
        dueTime: resolvedDueTime,
        priority,
      });
    }

    setSaving(true);
    try {
      await completeOnboarding({
        accounts,
        tasks: finalTasks,
      });
    } catch (error) {
      setErrorMsg(error?.message || 'Could not save setup. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.flex}>
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>
          <View style={styles.wrapper}>
            {/* Step Progress Indicator */}
            <View style={styles.progressHeader}>
              <Text style={styles.brandText}>Navigo_MT</Text>
              <Text style={styles.stepIndicator}>Step {step} of 3</Text>
            </View>
            <View style={styles.progressBarRow}>
              {[1, 2, 3].map((idx) => (
                <View
                  key={idx}
                  style={[styles.progressSegment, idx <= step && styles.progressSegmentActive]}
                />
              ))}
            </View>

            {/* STEP 1: WELCOME SCREEN */}
            {step === 1 && (
              <View style={styles.card}>
                <View style={styles.heroIconWrap}>
                  <Sparkles size={30} color={COLORS.primary} strokeWidth={2.2} />
                </View>

                <Text style={styles.welcomeTitle}>Welcome, {firstName}!</Text>
                <Text style={styles.welcomeSubtitle}>
                  Your Navigo_MT account is ready. Let&apos;s quickly set up your personal accounts
                  and daily tasks so your dashboard reflects your real balances from day one.
                </Text>

                <View style={styles.featureList}>
                  <View style={styles.featureItem}>
                    <View style={styles.featureIcon}>
                      <Wallet size={18} color={COLORS.primary} strokeWidth={2.1} />
                    </View>
                    <View style={styles.featureTextWrap}>
                      <Text style={styles.featureTitle}>Personal Accounts</Text>
                      <Text style={styles.featureDesc}>
                        Track Savings, Current, Cash, and UPI wallets without sharing bank
                        credentials.
                      </Text>
                    </View>
                  </View>

                  <View style={styles.featureItem}>
                    <View style={styles.featureIcon}>
                      <ListTodo size={18} color={COLORS.primary} strokeWidth={2.1} />
                    </View>
                    <View style={styles.featureTextWrap}>
                      <Text style={styles.featureTitle}>Optional To-Do Setup</Text>
                      <Text style={styles.featureDesc}>
                        Add quick reminders with due dates and priorities, or skip straight to the
                        Dashboard.
                      </Text>
                    </View>
                  </View>
                </View>

                {!!errorMsg && <Text style={styles.errorBanner}>{errorMsg}</Text>}

                <Pressable
                  onPress={() => {
                    setErrorMsg('');
                    setStep(2);
                  }}
                  disabled={saving}
                  style={({ pressed }) => [styles.primaryBtn, pressed && styles.pressed]}>
                  <Text style={styles.primaryBtnText}>Set Up My Accounts</Text>
                  <ArrowRight size={17} color={COLORS.textOnPrimary} strokeWidth={2.3} />
                </Pressable>

                <Pressable
                  onPress={() => finishSetup({ skipTasks: true })}
                  disabled={saving}
                  style={({ pressed }) => [styles.ghostBtn, pressed && styles.pressed]}>
                  {saving ? (
                    <ActivityIndicator size="small" color={COLORS.textMuted} />
                  ) : (
                    <Text style={styles.ghostBtnText}>Skip Setup &amp; Go to Dashboard</Text>
                  )}
                </Pressable>
              </View>
            )}

            {/* STEP 2: ADD ACCOUNTS */}
            {step === 2 && (
              <View style={styles.card}>
                <View style={styles.cardHeaderRow}>
                  <Pressable onPress={() => setStep(1)} style={styles.backBtn}>
                    <ArrowLeft size={18} color={COLORS.textSecondary} strokeWidth={2.2} />
                  </Pressable>
                  <View style={styles.cardHeaderText}>
                    <Text style={styles.cardTitle}>Add Your Accounts</Text>
                    <Text style={styles.cardSubtitle}>
                      Add bank accounts or wallets with opening balances in ₹.
                    </Text>
                  </View>
                </View>

                {accounts.length > 0 && (
                  <View style={styles.addedList}>
                    <Text style={styles.addedListLabel}>
                      Added Accounts ({accounts.length})
                    </Text>
                    {accounts.map((acc) => (
                      <View key={acc.localId} style={styles.addedItemCard}>
                        <View style={styles.addedItemInfo}>
                          <Text style={styles.addedItemTitle}>{acc.name}</Text>
                          <Text style={styles.addedItemMeta}>
                            {acc.accountType} • {formatINR(acc.balance)}
                          </Text>
                        </View>
                        <Pressable
                          onPress={() => handleRemoveAccount(acc.localId)}
                          accessibilityLabel={`Remove ${acc.name}`}
                          style={styles.deleteBtn}>
                          <Trash2 size={16} color={COLORS.expense} strokeWidth={2} />
                        </Pressable>
                      </View>
                    ))}
                  </View>
                )}

                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>Bank / Account Name</Text>
                  <TextInput
                    value={accountName}
                    onChangeText={(text) => {
                      setAccountName(text);
                      if (errorMsg) setErrorMsg('');
                    }}
                    placeholder="e.g. HDFC Savings, Cash Wallet, GPay"
                    placeholderTextColor={COLORS.textMuted}
                    style={styles.input}
                  />
                </View>

                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>Account Type</Text>
                  <View style={styles.chipGrid}>
                    {ACCOUNT_TYPES.map((typeItem) => {
                      const IconComponent = typeItem.icon;
                      const isSelected = accountType === typeItem.id;
                      return (
                        <Pressable
                          key={typeItem.id}
                          onPress={() => setAccountType(typeItem.id)}
                          style={[styles.typeChip, isSelected && styles.typeChipActive]}>
                          <IconComponent
                            size={15}
                            color={isSelected ? COLORS.primaryDark : COLORS.textMuted}
                            strokeWidth={2.1}
                          />
                          <Text
                            style={[styles.typeChipText, isSelected && styles.typeChipTextActive]}>
                            {typeItem.label}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>

                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>Opening Balance (₹)</Text>
                  <TextInput
                    value={openingBalance}
                    onChangeText={(text) => {
                      setOpeningBalance(text);
                      if (errorMsg) setErrorMsg('');
                    }}
                    placeholder="e.g. 25000"
                    placeholderTextColor={COLORS.textMuted}
                    keyboardType="numeric"
                    style={styles.input}
                  />
                </View>

                <Pressable
                  onPress={handleAddAnotherAccount}
                  style={({ pressed }) => [styles.outlineBtn, pressed && styles.pressed]}>
                  <Plus size={16} color={COLORS.primaryDark} strokeWidth={2.4} />
                  <Text style={styles.outlineBtnText}>Add Another Account</Text>
                </Pressable>

                {!!errorMsg && <Text style={styles.errorBanner}>{errorMsg}</Text>}

                <View style={styles.footerRow}>
                  <Pressable
                    onPress={handleSkipAccounts}
                    style={({ pressed }) => [styles.secondaryBtn, pressed && styles.pressed]}>
                    <Text style={styles.secondaryBtnText}>Skip for Now</Text>
                  </Pressable>

                  <Pressable
                    onPress={handleAccountsContinue}
                    style={({ pressed }) => [
                      styles.primaryBtn,
                      styles.flexBtn,
                      pressed && styles.pressed,
                    ]}>
                    <Text style={styles.primaryBtnText}>Continue</Text>
                    <ArrowRight size={17} color={COLORS.textOnPrimary} strokeWidth={2.3} />
                  </Pressable>
                </View>
              </View>
            )}

            {/* STEP 3: OPTIONAL TO-DO SETUP */}
            {step === 3 && (
              <View style={styles.card}>
                <View style={styles.cardHeaderRow}>
                  <Pressable onPress={() => setStep(2)} style={styles.backBtn}>
                    <ArrowLeft size={18} color={COLORS.textSecondary} strokeWidth={2.2} />
                  </Pressable>
                  <View style={styles.cardHeaderText}>
                    <Text style={styles.cardTitle}>Optional To-Do Setup</Text>
                    <Text style={styles.cardSubtitle}>
                      Add tasks you want to stay on top of, or skip to Dashboard.
                    </Text>
                  </View>
                </View>

                {tasks.length > 0 && (
                  <View style={styles.addedList}>
                    <Text style={styles.addedListLabel}>Queued Tasks ({tasks.length})</Text>
                    {tasks.map((task) => {
                      const pStyle = PRIORITY_COLORS[task.priority] || PRIORITY_COLORS.Medium;
                      return (
                        <View key={task.localId} style={styles.addedItemCard}>
                          <View style={styles.addedItemInfo}>
                            <Text style={styles.addedItemTitle}>{task.title}</Text>
                            <View style={styles.taskMetaRow}>
                              <Calendar size={12} color={COLORS.textMuted} strokeWidth={2} />
                              <Text style={styles.addedItemMeta}>
                                {[task.dueDate, task.dueTime].filter(Boolean).join(' • ')}
                              </Text>
                              <View style={[styles.priorityBadge, { backgroundColor: pStyle.bg }]}>
                                <Text style={[styles.priorityText, { color: pStyle.text }]}>
                                  {task.priority}
                                </Text>
                              </View>
                            </View>
                          </View>
                          <Pressable
                            onPress={() => handleRemoveTask(task.localId)}
                            accessibilityLabel={`Remove ${task.title}`}
                            style={styles.deleteBtn}>
                            <Trash2 size={16} color={COLORS.expense} strokeWidth={2} />
                          </Pressable>
                        </View>
                      );
                    })}
                  </View>
                )}

                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>Task Title</Text>
                  <TextInput
                    value={taskTitle}
                    onChangeText={(text) => {
                      setTaskTitle(text);
                      if (errorMsg) setErrorMsg('');
                    }}
                    placeholder="e.g. Pay broadband bill"
                    placeholderTextColor={COLORS.textMuted}
                    style={styles.input}
                  />
                </View>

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
                    placeholder="Or enter a specific date (e.g. 15 Dec)"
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
                    placeholder="Or enter a time (e.g. 4:30 PM)"
                    placeholderTextColor={COLORS.textMuted}
                    style={[styles.input, styles.compactInput]}
                  />
                </View>

                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>Priority</Text>
                  <View style={styles.chipRow}>
                    {PRIORITIES.map((item) => {
                      const active = priority === item;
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

                <Pressable
                  onPress={handleAddTask}
                  style={({ pressed }) => [styles.outlineBtn, pressed && styles.pressed]}>
                  <Plus size={16} color={COLORS.primaryDark} strokeWidth={2.4} />
                  <Text style={styles.outlineBtnText}>Add Task</Text>
                </Pressable>

                {!!errorMsg && <Text style={styles.errorBanner}>{errorMsg}</Text>}

                <View style={styles.footerRow}>
                  <Pressable
                    onPress={() => finishSetup({ skipTasks: true })}
                    disabled={saving}
                    style={({ pressed }) => [styles.secondaryBtn, pressed && styles.pressed]}>
                    <Text style={styles.secondaryBtnText}>Skip</Text>
                  </Pressable>

                  <Pressable
                    onPress={() => finishSetup({ skipTasks: false })}
                    disabled={saving}
                    style={({ pressed }) => [
                      styles.primaryBtn,
                      styles.flexBtn,
                      pressed && styles.pressed,
                      saving && styles.disabledBtn,
                    ]}>
                    {saving ? (
                      <ActivityIndicator color={COLORS.textOnPrimary} />
                    ) : (
                      <>
                        <Check size={17} color={COLORS.textOnPrimary} strokeWidth={2.4} />
                        <Text style={styles.primaryBtnText}>Finish Setup</Text>
                      </>
                    )}
                  </Pressable>
                </View>
              </View>
            )}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  scrollContent: {
    flexGrow: 1,
    padding: SPACING.lg,
    justifyContent: 'center',
  },
  wrapper: {
    width: '100%',
    maxWidth: 480,
    alignSelf: 'center',
    gap: SPACING.md,
  },
  progressHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  brandText: {
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
    color: COLORS.primary,
  },
  stepIndicator: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textMuted,
  },
  progressBarRow: {
    flexDirection: 'row',
    gap: SPACING.xs,
    marginBottom: SPACING.xs,
  },
  progressSegment: {
    flex: 1,
    height: 5,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.borderStrong,
  },
  progressSegmentActive: {
    backgroundColor: COLORS.primary,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.xl,
    padding: SPACING.xl,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: SPACING.md,
    ...SHADOWS.card,
  },
  heroIconWrap: {
    width: 60,
    height: 60,
    borderRadius: RADIUS.lg,
    backgroundColor: COLORS.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
  },
  welcomeTitle: {
    fontSize: 24,
    fontWeight: '800',
    color: COLORS.textPrimary,
    textAlign: 'center',
    letterSpacing: -0.4,
  },
  welcomeSubtitle: {
    fontSize: 14,
    color: COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
  },
  featureList: {
    gap: SPACING.sm,
    marginVertical: SPACING.xs,
  },
  featureItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: SPACING.md,
    backgroundColor: COLORS.background,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  featureIcon: {
    width: 36,
    height: 36,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  featureTextWrap: {
    flex: 1,
    gap: 2,
  },
  featureTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  featureDesc: {
    fontSize: 12,
    color: COLORS.textMuted,
    lineHeight: 17,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: SPACING.md,
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  cardHeaderText: {
    flex: 1,
  },
  cardTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: COLORS.textPrimary,
    letterSpacing: -0.3,
  },
  cardSubtitle: {
    fontSize: 13,
    color: COLORS.textMuted,
    marginTop: 2,
  },
  addedList: {
    gap: SPACING.xs,
  },
  addedListLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.primaryDark,
  },
  addedItemCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.surfaceTint,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.primarySoft,
    gap: SPACING.sm,
  },
  addedItemInfo: {
    flex: 1,
    gap: 3,
  },
  addedItemTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  addedItemMeta: {
    fontSize: 12,
    color: COLORS.textSecondary,
    fontWeight: '500',
  },
  taskMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  priorityBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: RADIUS.pill,
  },
  priorityText: {
    fontSize: 10,
    fontWeight: '700',
  },
  deleteBtn: {
    width: 32,
    height: 32,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.expenseBg,
    alignItems: 'center',
    justifyContent: 'center',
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
    marginTop: 2,
    paddingVertical: 9,
    fontSize: 13,
  },
  chipGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.sm,
  },
  typeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  typeChipActive: {
    backgroundColor: COLORS.primaryLight,
    borderColor: COLORS.primary,
  },
  typeChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  typeChipTextActive: {
    color: COLORS.primaryDark,
    fontWeight: '700',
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
    fontWeight: '700',
  },
  outlineBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderWidth: 1.5,
    borderColor: COLORS.primary,
    backgroundColor: COLORS.surfaceTint,
    borderRadius: RADIUS.md,
    paddingVertical: 12,
  },
  outlineBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.primaryDark,
  },
  footerRow: {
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
    gap: SPACING.sm,
    backgroundColor: COLORS.primary,
    borderRadius: RADIUS.md,
    paddingVertical: 14,
    paddingHorizontal: SPACING.lg,
  },
  primaryBtnText: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.textOnPrimary,
  },
  secondaryBtn: {
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: RADIUS.md,
    paddingVertical: 14,
    paddingHorizontal: SPACING.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryBtnText: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  ghostBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: SPACING.sm,
  },
  ghostBtnText: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textMuted,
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
  pressed: {
    opacity: 0.85,
  },
  disabledBtn: {
    opacity: 0.65,
  },
});
