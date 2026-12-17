import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  Briefcase,
  Calendar,
  Eye,
  EyeOff,
  Minus,
  Plus,
  Receipt,
  RefreshCw,
} from 'lucide-react-native';

import BottomNavBar from '@/components/dashboard/BottomNavBar';
import AddTransactionModal from '@/components/transactions/AddTransactionModal';
import InternalTransferModal from '@/components/transactions/InternalTransferModal';
import { COLORS, RADIUS, SHADOWS, SPACING } from '@/constants/dashboardTheme';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { subscribeToUserDashboardData } from '@/services/firestoreService';
import { resolveTransactionDate } from '@/utils/dashboardAnalytics';
import { formatINR } from '@/utils/formatters';

const TYPE_FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'income', label: 'Income' },
  { id: 'expense', label: 'Expenses' },
  { id: 'transfer', label: 'Transfers' },
];

const MONTH_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

function getMonthKeyFromDate(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

function getMonthLabelFromKey(key) {
  const [year, month] = key.split('-');
  const idx = Number(month) - 1;
  return `${MONTH_SHORT[idx] || month} ${year}`;
}

/**
 * Transactions Screen for managing Income, Expenses, and Internal Transfers in real time.
 */
export default function TransactionsScreen() {
  const { width } = useWindowDimensions();
  const isWideScreen = width >= 768;
  const { user: authUser } = useAuth();
  const { registerUndo } = useToast();

  const [accounts, setAccounts] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [retryToken, setRetryToken] = useState(0);

  const [selectedMonth, setSelectedMonth] = useState('all'); // 'all' | 'YYYY-MM'
  const [selectedType, setSelectedType] = useState('all'); // 'all' | 'income' | 'expense' | 'transfer'
  const [hideBalance, setHideBalance] = useState(false);
  const [toastMessage, setToastMessage] = useState('');

  const [txModalType, setTxModalType] = useState(null); // 'income' | 'expense' | null
  const [transferModalVisible, setTransferModalVisible] = useState(false);

  const toastTimerRef = useRef(null);

  const showToast = useCallback((message) => {
    setToastMessage(message);
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = setTimeout(() => {
      setToastMessage('');
    }, 2800);
  }, []);

  useEffect(() => {
    if (!authUser?.uid) return undefined;

    setLoading(true);
    setErrorMsg('');

    let accountsLoaded = false;
    let transactionsLoaded = false;

    const markLoadedIfReady = () => {
      if (accountsLoaded && transactionsLoaded) {
        setLoading(false);
      }
    };

    const unsubscribe = subscribeToUserDashboardData(authUser.uid, {
      onAccounts: (liveAccounts) => {
        setAccounts(liveAccounts);
        accountsLoaded = true;
        markLoadedIfReady();
      },
      onTransactions: (liveTransactions) => {
        setTransactions(liveTransactions);
        transactionsLoaded = true;
        markLoadedIfReady();
      },
      onError: (err) => {
        setErrorMsg(err?.message || 'Unable to load transactions from Firestore.');
        setLoading(false);
      },
    });

    return unsubscribe;
  }, [authUser?.uid, retryToken]);

  const monthOptions = useMemo(() => {
    const keys = new Set();
    const now = new Date();
    for (let offset = 0; offset < 6; offset += 1) {
      const d = new Date(now.getFullYear(), now.getMonth() - offset, 1);
      keys.add(getMonthKeyFromDate(d));
    }
    transactions.forEach((tx) => {
      const txDate = resolveTransactionDate(tx);
      keys.add(getMonthKeyFromDate(txDate));
    });

    const sortedKeys = Array.from(keys).sort((a, b) => (a < b ? 1 : -1));
    return [
      { id: 'all', label: 'All Months' },
      ...sortedKeys.map((key) => ({ id: key, label: getMonthLabelFromKey(key) })),
    ];
  }, [transactions]);

  const monthFilteredTransactions = useMemo(() => {
    if (selectedMonth === 'all') return transactions;
    return transactions.filter((tx) => {
      const txDate = resolveTransactionDate(tx);
      return getMonthKeyFromDate(txDate) === selectedMonth;
    });
  }, [transactions, selectedMonth]);

  const summary = useMemo(
    () =>
      monthFilteredTransactions.reduce(
        (acc, tx) => {
          const amt = Number(tx.amount) || 0;
          if (tx.type === 'income') acc.income += amt;
          else if (tx.type === 'expense') acc.expense += amt;
          else if (tx.type === 'transfer') acc.transfer += amt;
          return acc;
        },
        { income: 0, expense: 0, transfer: 0 }
      ),
    [monthFilteredTransactions]
  );

  const visibleTransactions = useMemo(() => {
    if (selectedType === 'all') return monthFilteredTransactions;
    return monthFilteredTransactions.filter((tx) => tx.type === selectedType);
  }, [monthFilteredTransactions, selectedType]);

  const handleSelectTab = (tabId) => {
    if (tabId === 'Home') {
      router.replace('/');
      return;
    }
    if (tabId === 'Accounts') {
      router.replace('/accounts');
      return;
    }
    if (tabId === 'To-Do') {
      router.replace('/todo');
      return;
    }
    if (tabId === 'Analytics') {
      router.replace('/analytics');
      return;
    }
    if (tabId === 'Transactions') return;
    showToast(`${tabId} screen is coming soon`);
  };

  const handleOpenQuickAction = (action) => {
    if (action === 'transfer') {
      if (accounts.length < 2) {
        showToast('Add at least two accounts to make an internal transfer');
        return;
      }
      setTransferModalVisible(true);
      return;
    }

    if (accounts.length === 0) {
      showToast('Add an account in Accounts first');
      return;
    }
    setTxModalType(action);
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <View style={styles.root}>
        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={[
            styles.scrollContent,
            isWideScreen && styles.wideScrollContent,
          ]}
          showsVerticalScrollIndicator={false}>
          {/* Header */}
          <View style={styles.headerRow}>
            <View>
              <Text style={styles.pageTitle}>Transactions</Text>
              <Text style={styles.pageSubtitle}>
                {visibleTransactions.length === 1
                  ? '1 transaction'
                  : `${visibleTransactions.length} transactions`}
              </Text>
            </View>

            <Pressable
              onPress={() => setHideBalance((prev) => !prev)}
              accessibilityLabel={hideBalance ? 'Show amounts' : 'Hide amounts'}
              style={({ pressed }) => [styles.iconBtn, pressed && styles.pressed]}>
              {hideBalance ? (
                <EyeOff size={18} color={COLORS.textPrimary} strokeWidth={2} />
              ) : (
                <Eye size={18} color={COLORS.textPrimary} strokeWidth={2} />
              )}
            </Pressable>
          </View>

          {/* Monthly Filter */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.monthStrip}>
            {monthOptions.map((option) => {
              const active = selectedMonth === option.id;
              return (
                <Pressable
                  key={option.id}
                  onPress={() => setSelectedMonth(option.id)}
                  style={[styles.monthChip, active && styles.monthChipActive]}>
                  <Calendar
                    size={13}
                    color={active ? COLORS.primaryDark : COLORS.textMuted}
                    strokeWidth={2.1}
                  />
                  <Text style={[styles.monthChipText, active && styles.monthChipTextActive]}>
                    {option.label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          {/* 3 Summary Cards */}
          <View style={styles.summaryRow}>
            <View style={styles.summaryCard}>
              <View style={[styles.summaryIconBox, styles.incomeBg]}>
                <ArrowDownLeft size={16} color={COLORS.income} strokeWidth={2.4} />
              </View>
              <Text style={styles.summaryLabel}>Total Income</Text>
              <Text
                style={[styles.summaryValue, styles.incomeText]}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.7}>
                {formatINR(summary.income, { hidden: hideBalance })}
              </Text>
            </View>

            <View style={styles.summaryCard}>
              <View style={[styles.summaryIconBox, styles.expenseBg]}>
                <ArrowUpRight size={16} color={COLORS.expense} strokeWidth={2.4} />
              </View>
              <Text style={styles.summaryLabel}>Total Expenses</Text>
              <Text
                style={[styles.summaryValue, styles.expenseText]}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.7}>
                {formatINR(summary.expense, { hidden: hideBalance })}
              </Text>
            </View>

            <View style={styles.summaryCard}>
              <View style={[styles.summaryIconBox, styles.transferBg]}>
                <ArrowLeftRight size={16} color={COLORS.transfer} strokeWidth={2.3} />
              </View>
              <Text style={styles.summaryLabel}>Internal Transfers</Text>
              <Text
                style={[styles.summaryValue, styles.transferText]}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.7}>
                {formatINR(summary.transfer, { hidden: hideBalance })}
              </Text>
            </View>
          </View>

          {/* Quick Actions */}
          <View style={styles.actionsRow}>
            <Pressable
              onPress={() => handleOpenQuickAction('income')}
              accessibilityRole="button"
              style={({ pressed }) => [styles.actionBtn, pressed && styles.pressed]}>
              <View style={[styles.actionIconWrap, styles.incomeBg]}>
                <Plus size={18} color={COLORS.income} strokeWidth={2.4} />
              </View>
              <Text style={styles.actionLabel}>Add Income</Text>
            </Pressable>

            <Pressable
              onPress={() => handleOpenQuickAction('expense')}
              accessibilityRole="button"
              style={({ pressed }) => [styles.actionBtn, pressed && styles.pressed]}>
              <View style={[styles.actionIconWrap, styles.expenseBg]}>
                <Minus size={18} color={COLORS.expense} strokeWidth={2.4} />
              </View>
              <Text style={styles.actionLabel}>Add Expense</Text>
            </Pressable>

            <Pressable
              onPress={() => handleOpenQuickAction('transfer')}
              accessibilityRole="button"
              style={({ pressed }) => [styles.actionBtn, pressed && styles.pressed]}>
              <View style={[styles.actionIconWrap, styles.transferBg]}>
                <ArrowLeftRight size={18} color={COLORS.transfer} strokeWidth={2.2} />
              </View>
              <Text style={styles.actionLabel}>Internal Transfer</Text>
            </Pressable>
          </View>

          {/* Type Filter Chips */}
          <View style={styles.filterRow}>
            {TYPE_FILTERS.map((filter) => {
              const active = selectedType === filter.id;
              return (
                <Pressable
                  key={filter.id}
                  onPress={() => setSelectedType(filter.id)}
                  style={[styles.typeFilterChip, active && styles.typeFilterChipActive]}>
                  <Text
                    style={[
                      styles.typeFilterText,
                      active && styles.typeFilterTextActive,
                    ]}>
                    {filter.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {/* Transaction History */}
          <View style={styles.historySection}>
            <Text style={styles.sectionTitle}>Transaction History</Text>

            {loading ? (
              <View style={styles.stateCard}>
                <ActivityIndicator size="small" color={COLORS.primary} />
                <Text style={styles.stateSubtitle}>Loading live transactions...</Text>
              </View>
            ) : errorMsg ? (
              <View style={styles.stateCard}>
                <Text style={styles.errorTitle}>Could not load transactions</Text>
                <Text style={styles.stateSubtitle}>{errorMsg}</Text>
                <Pressable
                  onPress={() => setRetryToken((prev) => prev + 1)}
                  style={({ pressed }) => [styles.retryBtn, pressed && styles.pressed]}>
                  <RefreshCw size={14} color={COLORS.textOnPrimary} strokeWidth={2.3} />
                  <Text style={styles.retryText}>Retry</Text>
                </Pressable>
              </View>
            ) : visibleTransactions.length === 0 ? (
              <View style={styles.stateCard}>
                <Receipt size={26} color={COLORS.primary} strokeWidth={2} />
                <Text style={styles.emptyTitle}>No transactions found</Text>
                <Text style={styles.stateSubtitle}>
                  Record an income, expense, or internal transfer above to see it here.
                </Text>
              </View>
            ) : (
              <View style={styles.listCard}>
                {visibleTransactions.map((tx, index) => {
                  const isIncome = tx.type === 'income';
                  const isCreditMovement =
                    tx.type === 'debt' || tx.type === 'lending_repayment';
                  const isDebitMovement =
                    tx.type === 'lending' || tx.type === 'debt_repayment';
                  const isTransfer =
                    tx.type === 'transfer' || isCreditMovement || isDebitMovement;
                  const isLast = index === visibleTransactions.length - 1;

                  const IconComp = isTransfer
                    ? ArrowLeftRight
                    : isIncome
                      ? Briefcase
                      : Receipt;
                  const iconColor = isIncome
                    ? COLORS.income
                    : isTransfer
                      ? COLORS.transfer
                      : COLORS.expense;
                  const iconBg = isIncome
                    ? COLORS.incomeBg
                    : isTransfer
                      ? COLORS.transferBg
                      : COLORS.expenseBg;
                  const typeLabel = isIncome
                    ? 'Income'
                    : tx.type === 'debt'
                      ? 'Debt'
                      : tx.type === 'lending'
                        ? 'Lent'
                        : tx.type === 'debt_repayment'
                          ? 'Debt Repay'
                          : tx.type === 'lending_repayment'
                            ? 'Repaid'
                            : isTransfer
                              ? 'Transfer'
                              : 'Expense';
                  const accountLabel =
                    tx.type === 'transfer' && tx.toAccount
                      ? `${tx.account} → ${tx.toAccount}`
                      : tx.account;
                  const dateDisplay = tx.date ? `${tx.date} • ${tx.time}` : tx.time;

                  const formattedAmount = hideBalance
                    ? '₹ ••••'
                    : isIncome || isCreditMovement
                      ? formatINR(tx.amount, { showSign: true })
                      : tx.type === 'transfer'
                        ? formatINR(tx.amount)
                        : formatINR(-tx.amount, { showSign: true });

                  return (
                    <View
                      key={tx.id}
                      style={[styles.txRow, !isLast && styles.txRowBorder]}>
                      <View style={[styles.txIconWrap, { backgroundColor: iconBg }]}>
                        <IconComp size={18} color={iconColor} strokeWidth={2.1} />
                      </View>

                      <View style={styles.txBody}>
                        <View style={styles.txTopLine}>
                          <Text style={styles.txTitle} numberOfLines={1}>
                            {tx.title}
                          </Text>
                          <Text
                            style={[
                              styles.txAmount,
                              isIncome
                                ? styles.incomeText
                                : isTransfer
                                  ? styles.transferText
                                  : styles.expenseText,
                            ]}>
                            {formattedAmount}
                          </Text>
                        </View>

                        <View style={styles.txBadgesRow}>
                          <View style={[styles.typeBadge, { backgroundColor: iconBg }]}>
                            <Text style={[styles.typeBadgeText, { color: iconColor }]}>
                              {typeLabel}
                            </Text>
                          </View>
                          <View style={styles.accountBadge}>
                            <Text style={styles.accountBadgeText} numberOfLines={1}>
                              {accountLabel}
                            </Text>
                          </View>
                          <Text style={styles.categoryText} numberOfLines={1}>
                            {tx.category}
                          </Text>
                        </View>

                        <Text style={styles.dateTimeText} numberOfLines={1}>
                          {dateDisplay}
                        </Text>

                        {!!tx.description && (
                          <Text style={styles.descriptionText} numberOfLines={2}>
                            {tx.description}
                          </Text>
                        )}
                      </View>
                    </View>
                  );
                })}
              </View>
            )}
          </View>
        </ScrollView>

        {!!toastMessage && (
          <View style={styles.toastWrapper} pointerEvents="none">
            <View style={styles.toastPill}>
              <Text style={styles.toastText}>{toastMessage}</Text>
            </View>
          </View>
        )}

        <BottomNavBar activeTab="Transactions" onSelectTab={handleSelectTab} />

        <AddTransactionModal
          visible={Boolean(txModalType)}
          type={txModalType || 'expense'}
          uid={authUser?.uid}
          accounts={accounts}
          onClose={() => setTxModalType(null)}
          onSuccess={(msg, undoFn) => {
            if (typeof undoFn === 'function') registerUndo(undoFn, msg);
          }}
        />

        <InternalTransferModal
          visible={transferModalVisible}
          uid={authUser?.uid}
          accounts={accounts}
          onClose={() => setTransferModalVisible(false)}
          onSuccess={(msg, undoFn) => {
            if (typeof undoFn === 'function') registerUndo(undoFn, msg);
          }}
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  root: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.sm,
    paddingBottom: SPACING.xxl,
    gap: SPACING.lg,
  },
  wideScrollContent: {
    maxWidth: 680,
    width: '100%',
    alignSelf: 'center',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: SPACING.xs,
  },
  pageTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: COLORS.textPrimary,
    letterSpacing: -0.3,
  },
  pageSubtitle: {
    fontSize: 12,
    color: COLORS.textMuted,
    marginTop: 2,
  },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
    ...SHADOWS.card,
  },
  monthStrip: {
    gap: SPACING.sm,
    paddingRight: SPACING.xs,
  },
  monthChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  monthChipActive: {
    backgroundColor: COLORS.primaryLight,
    borderColor: COLORS.primary,
  },
  monthChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  monthChipTextActive: {
    color: COLORS.primaryDark,
    fontWeight: '700',
  },
  summaryRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  summaryCard: {
    flex: 1,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    padding: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 4,
    ...SHADOWS.card,
  },
  summaryIconBox: {
    width: 30,
    height: 30,
    borderRadius: RADIUS.sm,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  summaryLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.textMuted,
  },
  summaryValue: {
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  incomeBg: {
    backgroundColor: COLORS.incomeBg,
  },
  expenseBg: {
    backgroundColor: COLORS.expenseBg,
  },
  transferBg: {
    backgroundColor: COLORS.transferBg,
  },
  incomeText: {
    color: COLORS.income,
  },
  expenseText: {
    color: COLORS.expense,
  },
  transferText: {
    color: COLORS.transfer,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  actionBtn: {
    flex: 1,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    paddingVertical: SPACING.md,
    paddingHorizontal: SPACING.xs,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: SPACING.xs,
    ...SHADOWS.card,
  },
  actionIconWrap: {
    width: 38,
    height: 38,
    borderRadius: RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textPrimary,
    textAlign: 'center',
  },
  filterRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  typeFilterChip: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
  },
  typeFilterChipActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  typeFilterText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  typeFilterTextActive: {
    color: COLORS.textOnPrimary,
    fontWeight: '700',
  },
  historySection: {
    gap: SPACING.md,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: COLORS.textPrimary,
    letterSpacing: -0.2,
  },
  stateCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.xl,
    padding: SPACING.xl,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    gap: SPACING.sm,
    ...SHADOWS.card,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  errorTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.expense,
  },
  stateSubtitle: {
    fontSize: 12,
    color: COLORS.textMuted,
    textAlign: 'center',
    lineHeight: 18,
  },
  retryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.primary,
    paddingHorizontal: SPACING.lg,
    paddingVertical: 10,
    borderRadius: RADIUS.pill,
    marginTop: SPACING.xs,
  },
  retryText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textOnPrimary,
  },
  listCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.xl,
    borderWidth: 1,
    borderColor: COLORS.border,
    overflow: 'hidden',
    ...SHADOWS.card,
  },
  txRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingVertical: SPACING.md,
    paddingHorizontal: SPACING.lg,
    gap: SPACING.md,
  },
  txRowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  txIconWrap: {
    width: 40,
    height: 40,
    borderRadius: RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  txBody: {
    flex: 1,
    gap: 4,
  },
  txTopLine: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.sm,
  },
  txTitle: {
    flex: 1,
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  txAmount: {
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  txBadgesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  typeBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: RADIUS.pill,
  },
  typeBadgeText: {
    fontSize: 10,
    fontWeight: '700',
  },
  accountBadge: {
    backgroundColor: COLORS.primaryLight,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: RADIUS.pill,
  },
  accountBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: COLORS.primaryDark,
  },
  categoryText: {
    fontSize: 11,
    color: COLORS.textSecondary,
    fontWeight: '500',
  },
  dateTimeText: {
    fontSize: 11,
    color: COLORS.textMuted,
  },
  descriptionText: {
    fontSize: 12,
    color: COLORS.textSecondary,
    fontStyle: 'italic',
  },
  toastWrapper: {
    position: 'absolute',
    bottom: 84,
    left: SPACING.lg,
    right: SPACING.lg,
    alignItems: 'center',
  },
  toastPill: {
    backgroundColor: COLORS.primaryDeep,
    paddingHorizontal: SPACING.lg,
    paddingVertical: 10,
    borderRadius: RADIUS.pill,
  },
  toastText: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textOnPrimary,
  },
  pressed: {
    opacity: 0.85,
  },
});
