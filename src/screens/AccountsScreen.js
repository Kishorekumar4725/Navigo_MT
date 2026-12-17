import React, { useEffect, useMemo, useRef, useState } from 'react';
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
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  Banknote,
  Building2,
  Eye,
  EyeOff,
  Landmark,
  Plus,
  Smartphone,
  Wallet,
  X,
} from 'lucide-react-native';

import BottomNavBar from '@/components/dashboard/BottomNavBar';
import RecentTransactions from '@/components/dashboard/RecentTransactions';
import { COLORS, RADIUS, SHADOWS, SPACING } from '@/constants/dashboardTheme';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import {
  addUserAccount,
  deleteUserAccount,
  restoreUserAccount,
  subscribeToUserDashboardData,
} from '@/services/firestoreService';
import { formatINR } from '@/utils/formatters';

const ACCOUNT_ICON_MAP = {
  landmark: Landmark,
  building: Building2,
  banknote: Banknote,
  smartphone: Smartphone,
};

const ACCOUNT_TYPES = [
  { id: 'Savings', label: 'Savings', icon: Landmark },
  { id: 'Current', label: 'Current', icon: Building2 },
  { id: 'Cash Wallet', label: 'Cash Wallet', icon: Banknote },
  { id: 'UPI Wallet', label: 'UPI Wallet', icon: Smartphone },
];

/**
 * Accounts Screen displaying account details, balances, and recent transactions per account.
 */
export default function AccountsScreen() {
  const { width } = useWindowDimensions();
  const isWideScreen = width >= 768;
  const { accountId: initialAccountParam } = useLocalSearchParams();
  const { user: authUser } = useAuth();
  const { registerUndo } = useToast();

  const [accounts, setAccounts] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [selectedAccountId, setSelectedAccountId] = useState(null);
  const [txFilter, setTxFilter] = useState('all'); // 'all' | accountId
  const [hideBalance, setHideBalance] = useState(true);
  const [revealedAccounts, setRevealedAccounts] = useState({});
  const toggleAccountVisibility = (accountId) => {
    setRevealedAccounts((prev) => ({
      ...prev,
      [accountId]: !prev[accountId],
    }));
  };
  const [toastMessage, setToastMessage] = useState('');

  // Add Account Modal state
  const [addModalVisible, setAddModalVisible] = useState(false);
  const [newName, setNewName] = useState('');
  const [newType, setNewType] = useState('Savings');
  const [newBalance, setNewBalance] = useState('');
  const [savingAccount, setSavingAccount] = useState(false);
  const [formError, setFormError] = useState('');
  const [closeTarget, setCloseTarget] = useState(null);
  const [closingAccount, setClosingAccount] = useState(false);

  const toastTimerRef = useRef(null);

  const showToast = (message) => {
    setToastMessage(message);
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = setTimeout(() => {
      setToastMessage('');
    }, 2400);
  };

  useEffect(() => {
    if (!authUser?.uid) return undefined;

    const unsubscribe = subscribeToUserDashboardData(authUser.uid, {
      onAccounts: (liveAccounts) => {
        setAccounts(liveAccounts);
        setSelectedAccountId((prevId) => {
          if (
            typeof initialAccountParam === 'string' &&
            liveAccounts.some((acc) => acc.id === initialAccountParam) &&
            !prevId
          ) {
            return initialAccountParam;
          }
          if (prevId && liveAccounts.some((acc) => acc.id === prevId)) {
            return prevId;
          }
          return liveAccounts[0]?.id || null;
        });
      },
      onTransactions: (liveTransactions) => {
        setTransactions(liveTransactions);
      },
      onError: () => {
        showToast('Unable to sync accounts from Firestore');
      },
    });

    return unsubscribe;
  }, [authUser?.uid, initialAccountParam]);

  useEffect(() => {
    if (typeof initialAccountParam === 'string' && initialAccountParam) {
      setSelectedAccountId(initialAccountParam);
      setTxFilter(initialAccountParam);
    }
  }, [initialAccountParam]);

  const totalBalance = useMemo(
    () => accounts.reduce((sum, acc) => sum + (Number(acc.balance) || 0), 0),
    [accounts]
  );

  const selectedAccount = useMemo(
    () => accounts.find((acc) => acc.id === selectedAccountId) || accounts[0] || null,
    [accounts, selectedAccountId]
  );

  const getTransactionsForAccount = (account) => {
    if (!account) return [];
    return transactions.filter(
      (tx) =>
        tx.accountId === account.id ||
        tx.toAccountId === account.id ||
        tx.account === account.name ||
        tx.toAccount === account.name
    );
  };

  const selectedAccountStats = useMemo(() => {
    if (!selectedAccount) {
      return { inflow: 0, outflow: 0, count: 0 };
    }
    const accountTxs = getTransactionsForAccount(selectedAccount);
    return accountTxs.reduce(
      (stats, tx) => {
        const amt = Number(tx.amount) || 0;
        if (tx.type === 'income' || tx.type === 'debt' || tx.type === 'lending_repayment') {
          stats.inflow += amt;
        } else if (tx.type === 'expense' || tx.type === 'lending' || tx.type === 'debt_repayment') {
          stats.outflow += amt;
        } else if (tx.type === 'transfer') {
          if (tx.toAccountId === selectedAccount.id || tx.toAccount === selectedAccount.name) {
            stats.inflow += amt;
          } else {
            stats.outflow += amt;
          }
        }
        stats.count += 1;
        return stats;
      },
      { inflow: 0, outflow: 0, count: 0 }
    );
  }, [selectedAccount, transactions]);

  const filteredTransactions = useMemo(() => {
    if (txFilter === 'all') {
      return transactions;
    }
    const filterAccount = accounts.find((acc) => acc.id === txFilter);
    return getTransactionsForAccount(filterAccount);
  }, [txFilter, accounts, transactions]);

  const handleSelectAccountCard = (account) => {
    setSelectedAccountId(account.id);
    setTxFilter(account.id);
  };

  const handleConfirmCloseAccount = async () => {
    if (!authUser?.uid || !closeTarget || closingAccount) return;
    const snapshot = { ...closeTarget };
    setClosingAccount(true);
    try {
      await deleteUserAccount(authUser.uid, snapshot.id);
      registerUndo(
        () => restoreUserAccount(authUser.uid, snapshot.id, snapshot),
        `Closed account: ${snapshot.name}`
      );
      if (txFilter === snapshot.id) {
        setTxFilter('all');
      }
      setCloseTarget(null);
    } catch {
      showToast('Could not close account. Please try again.');
    } finally {
      setClosingAccount(false);
    }
  };

  const handleSelectTab = (tabId) => {
    if (tabId === 'Home') {
      router.replace('/');
      return;
    }
    if (tabId === 'Transactions') {
      router.replace('/transactions');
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
    if (tabId === 'Accounts') return;
    showToast(`${tabId} screen is coming soon`);
  };

  const openAddAccountModal = () => {
    setNewName('');
    setNewType('Savings');
    setNewBalance('');
    setFormError('');
    setAddModalVisible(true);
  };

  const handleSaveAccount = async () => {
    setFormError('');
    const trimmedName = newName.trim();
    if (!trimmedName) {
      setFormError('Please enter a bank or account name.');
      return;
    }

    const cleanNum = newBalance.replace(/[^0-9.]/g, '');
    const parsedBalance = cleanNum === '' ? 0 : Number(cleanNum);
    if (Number.isNaN(parsedBalance) || parsedBalance < 0) {
      setFormError('Please enter a valid opening balance in ₹.');
      return;
    }

    if (!authUser?.uid) return;
    setSavingAccount(true);
    try {
      const createdId = await addUserAccount(authUser.uid, {
        name: trimmedName,
        accountType: newType,
        balance: parsedBalance,
      });
      registerUndo(
        () => deleteUserAccount(authUser.uid, createdId),
        `Added account: ${trimmedName}`
      );
      setAddModalVisible(false);
      setSelectedAccountId(createdId);
      setTxFilter(createdId);
    } catch {
      setFormError('Could not save account. Please try again.');
    } finally {
      setSavingAccount(false);
    }
  };

  const SelectedIcon = selectedAccount
    ? ACCOUNT_ICON_MAP[selectedAccount.icon] || Landmark
    : Wallet;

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
          {/* Page Header */}
          <View style={styles.headerRow}>
            <View>
              <Text style={styles.pageTitle}>My Accounts</Text>
              <Text style={styles.pageSubtitle}>
                {accounts.length === 1
                  ? '1 active account'
                  : `${accounts.length} active accounts`}
              </Text>
            </View>

            <View style={styles.headerActions}>
              <Pressable
                onPress={openAddAccountModal}
                accessibilityRole="button"
                style={({ pressed }) => [styles.addBtn, pressed && styles.pressed]}>
                <Plus size={16} color={COLORS.textOnPrimary} strokeWidth={2.4} />
                <Text style={styles.addBtnText}>Add</Text>
              </Pressable>
            </View>
          </View>

          {/* Net Balance Summary */}
          <View style={styles.summaryCard}>
            <View style={styles.summaryTopRow}>
              <Text style={styles.summaryLabel}>Combined Account Balance</Text>
              <Pressable
                onPress={() => setHideBalance((prev) => !prev)}
                accessibilityRole="button"
                accessibilityLabel={hideBalance ? 'Show combined balance' : 'Hide combined balance'}
                style={({ pressed }) => [styles.summaryEyeBtn, pressed && styles.pressed]}>
                {hideBalance ? (
                  <EyeOff size={18} color={COLORS.textOnPrimary} strokeWidth={2} />
                ) : (
                  <Eye size={18} color={COLORS.textOnPrimary} strokeWidth={2} />
                )}
              </Pressable>
            </View>
            <Text
              style={styles.summaryValue}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.75}>
              {formatINR(totalBalance, { hidden: hideBalance })}
            </Text>
          </View>

          {/* Accounts List */}
          {accounts.length === 0 ? (
            <View style={styles.emptyCard}>
              <Wallet size={28} color={COLORS.primary} strokeWidth={2} />
              <Text style={styles.emptyTitle}>No accounts added yet</Text>
              <Text style={styles.emptySubtitle}>
                Tap + Add above to add your Savings, Current, Cash, or UPI wallet.
              </Text>
            </View>
          ) : (
            <>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.accountsStrip}>
                {accounts.map((acc) => {
                  const IconComp = ACCOUNT_ICON_MAP[acc.icon] || Landmark;
                  const isSelected = selectedAccount?.id === acc.id;
                  const isAccountHidden = !revealedAccounts[acc.id];
                  return (
                    <Pressable
                      key={acc.id}
                      onPress={() => handleSelectAccountCard(acc)}
                      onLongPress={() => setCloseTarget(acc)}
                      delayLongPress={400}
                      accessibilityRole="button"
                      accessibilityHint="Long press to close and delete this account"
                      style={({ pressed }) => [
                        styles.accountCard,
                        isSelected && styles.accountCardActive,
                        pressed && styles.pressed,
                      ]}>
                      <View style={styles.accountCardTop}>
                        <View
                          style={[
                            styles.accountIconBox,
                            isSelected && styles.accountIconBoxActive,
                          ]}>
                          <IconComp
                            size={18}
                            color={isSelected ? COLORS.textOnPrimary : COLORS.primaryDark}
                            strokeWidth={2.1}
                          />
                        </View>
                        <Text style={styles.accountTypeTag}>{acc.accountType}</Text>
                      </View>

                      <Text style={styles.accountName} numberOfLines={1}>
                        {acc.name}
                      </Text>
                      <View style={styles.accountBalanceRow}>
                        <Text
                          style={styles.accountBalance}
                          numberOfLines={1}
                          adjustsFontSizeToFit
                          minimumFontScale={0.75}>
                          {formatINR(acc.balance, { hidden: isAccountHidden })}
                        </Text>
                        <Pressable
                          onPress={() => toggleAccountVisibility(acc.id)}
                          hitSlop={8}
                          accessibilityRole="button"
                          accessibilityLabel={
                            isAccountHidden ? `Show ${acc.name} balance` : `Hide ${acc.name} balance`
                          }
                          style={({ pressed }) => [styles.cardEyeBtn, pressed && styles.pressed]}>
                          {isAccountHidden ? (
                            <EyeOff size={15} color={COLORS.textMuted} strokeWidth={2} />
                          ) : (
                            <Eye size={15} color={COLORS.primaryDark} strokeWidth={2} />
                          )}
                        </Pressable>
                      </View>
                    </Pressable>
                  );
                })}
              </ScrollView>

              {/* Selected Account Details Card */}
              {selectedAccount && (
                <View style={styles.detailsCard}>
                  <View style={styles.detailsHeader}>
                    <View style={styles.detailsTitleGroup}>
                      <View style={styles.detailsIconWrap}>
                        <SelectedIcon size={20} color={COLORS.primaryDark} strokeWidth={2.2} />
                      </View>
                      <View style={styles.detailsMeta}>
                        <Text style={styles.detailsTitle}>{selectedAccount.name}</Text>
                        <Text style={styles.detailsType}>
                          {selectedAccount.accountType} • {selectedAccountStats.count}{' '}
                          {selectedAccountStats.count === 1 ? 'transaction' : 'transactions'}
                        </Text>
                      </View>
                    </View>

                    <View style={styles.detailsBalanceWrap}>
                      <Text style={styles.detailsBalanceLabel}>Balance</Text>
                      <View style={styles.detailsBalanceRow}>
                        <Text style={styles.detailsBalanceValue}>
                          {formatINR(selectedAccount.balance, {
                            hidden: !revealedAccounts[selectedAccount.id],
                          })}
                        </Text>
                        <Pressable
                          onPress={() => toggleAccountVisibility(selectedAccount.id)}
                          hitSlop={8}
                          accessibilityRole="button"
                          accessibilityLabel={
                            !revealedAccounts[selectedAccount.id]
                              ? `Show ${selectedAccount.name} balance`
                              : `Hide ${selectedAccount.name} balance`
                          }
                          style={({ pressed }) => [styles.cardEyeBtn, pressed && styles.pressed]}>
                          {!revealedAccounts[selectedAccount.id] ? (
                            <EyeOff size={15} color={COLORS.textMuted} strokeWidth={2} />
                          ) : (
                            <Eye size={15} color={COLORS.primaryDark} strokeWidth={2} />
                          )}
                        </Pressable>
                      </View>
                    </View>
                  </View>

                  <View style={styles.flowRow}>
                    <View style={styles.flowBox}>
                      <View style={[styles.flowIcon, styles.inflowBg]}>
                        <ArrowDownLeft size={15} color={COLORS.income} strokeWidth={2.4} />
                      </View>
                      <View style={styles.flowTextWrap}>
                        <Text style={styles.flowLabel}>Total Income</Text>
                        <Text
                          style={styles.inflowValue}
                          numberOfLines={1}
                          adjustsFontSizeToFit
                          minimumFontScale={0.75}>
                          {formatINR(selectedAccountStats.inflow)}
                        </Text>
                      </View>
                    </View>

                    <View style={styles.flowDivider} />

                    <View style={styles.flowBox}>
                      <View style={[styles.flowIcon, styles.outflowBg]}>
                        <ArrowUpRight size={15} color={COLORS.expense} strokeWidth={2.4} />
                      </View>
                      <View style={styles.flowTextWrap}>
                        <Text style={styles.flowLabel}>Total Expenses</Text>
                        <Text
                          style={styles.outflowValue}
                          numberOfLines={1}
                          adjustsFontSizeToFit
                          minimumFontScale={0.75}>
                          {formatINR(selectedAccountStats.outflow)}
                        </Text>
                      </View>
                    </View>
                  </View>
                </View>
              )}
            </>
          )}

          {/* Account Filter Chips + Recent Transactions */}
          <View style={styles.txSectionWrap}>
            {accounts.length > 0 && (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.filterChipsRow}>
                <Pressable
                  onPress={() => setTxFilter('all')}
                  style={[styles.filterChip, txFilter === 'all' && styles.filterChipActive]}>
                  <Text
                    style={[
                      styles.filterChipText,
                      txFilter === 'all' && styles.filterChipTextActive,
                    ]}>
                    All Accounts
                  </Text>
                </Pressable>

                {accounts.map((acc) => {
                  const active = txFilter === acc.id;
                  return (
                    <Pressable
                      key={acc.id}
                      onPress={() => {
                        setTxFilter(acc.id);
                        setSelectedAccountId(acc.id);
                      }}
                      style={[styles.filterChip, active && styles.filterChipActive]}>
                      <Text style={[styles.filterChipText, active && styles.filterChipTextActive]}>
                        {acc.name}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            )}

            <RecentTransactions
              title={
                txFilter === 'all'
                  ? 'Recent Transactions'
                  : `${selectedAccount?.name || 'Account'} Transactions`
              }
              transactions={filteredTransactions}
              hideBalance={false}
              showSeeAll={false}
              emptySubtitle={
                txFilter === 'all'
                  ? 'No transactions recorded yet.'
                  : `No transactions recorded for ${selectedAccount?.name || 'this account'} yet.`
              }
              onPressTransaction={(tx) => {
                const origin =
                  tx.type === 'transfer' && tx.toAccount
                    ? `${tx.account} → ${tx.toAccount}`
                    : tx.account;
                showToast(
                  `${tx.title} (${origin}) • ${formatINR(tx.amount)}`
                );
              }}
            />
          </View>
        </ScrollView>

        {!!toastMessage && (
          <View style={styles.toastWrapper} pointerEvents="none">
            <View style={styles.toastPill}>
              <Text style={styles.toastText}>{toastMessage}</Text>
            </View>
          </View>
        )}

        <BottomNavBar activeTab="Accounts" onSelectTab={handleSelectTab} />

        {/* Add Account Modal */}
        <Modal
          visible={addModalVisible}
          transparent
          animationType="fade"
          onRequestClose={() => setAddModalVisible(false)}>
          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            style={styles.backdrop}>
            <Pressable
              style={StyleSheet.absoluteFill}
              onPress={() => setAddModalVisible(false)}
            />
            <View style={styles.modalCard}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>Add New Account</Text>
                <Pressable
                  onPress={() => setAddModalVisible(false)}
                  style={styles.closeBtn}
                  accessibilityLabel="Close">
                  <X size={18} color={COLORS.textSecondary} strokeWidth={2.2} />
                </Pressable>
              </View>

              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>Bank / Account Name</Text>
                <TextInput
                  value={newName}
                  onChangeText={(text) => {
                    setNewName(text);
                    if (formError) setFormError('');
                  }}
                  placeholder="e.g. SBI Savings, Paytm UPI"
                  placeholderTextColor={COLORS.textMuted}
                  style={styles.input}
                />
              </View>

              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>Account Type</Text>
                <View style={styles.typeGrid}>
                  {ACCOUNT_TYPES.map((item) => {
                    const IconComp = item.icon;
                    const active = newType === item.id;
                    return (
                      <Pressable
                        key={item.id}
                        onPress={() => setNewType(item.id)}
                        style={[styles.typeChip, active && styles.typeChipActive]}>
                        <IconComp
                          size={15}
                          color={active ? COLORS.primaryDark : COLORS.textMuted}
                          strokeWidth={2.1}
                        />
                        <Text style={[styles.typeChipText, active && styles.typeChipTextActive]}>
                          {item.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>Opening Balance (₹)</Text>
                <TextInput
                  value={newBalance}
                  onChangeText={(text) => {
                    setNewBalance(text);
                    if (formError) setFormError('');
                  }}
                  placeholder="e.g. 15000"
                  placeholderTextColor={COLORS.textMuted}
                  keyboardType="numeric"
                  style={styles.input}
                />
              </View>

              {!!formError && <Text style={styles.errorText}>{formError}</Text>}

              <View style={styles.modalBtnRow}>
                <Pressable
                  onPress={() => setAddModalVisible(false)}
                  style={styles.secondaryBtn}>
                  <Text style={styles.secondaryBtnText}>Cancel</Text>
                </Pressable>
                <Pressable
                  onPress={handleSaveAccount}
                  disabled={savingAccount}
                  style={[styles.primaryBtn, styles.flexBtn]}>
                  {savingAccount ? (
                    <ActivityIndicator color={COLORS.textOnPrimary} />
                  ) : (
                    <Text style={styles.primaryBtnText}>Save Account</Text>
                  )}
                </Pressable>
              </View>
            </View>
          </KeyboardAvoidingView>
        </Modal>

        {/* Close / Delete Account Confirmation Modal */}
        <Modal
          visible={Boolean(closeTarget)}
          transparent
          animationType="fade"
          onRequestClose={() => (closingAccount ? null : setCloseTarget(null))}>
          <View style={styles.backdrop}>
            <Pressable
              style={StyleSheet.absoluteFill}
              onPress={() => (closingAccount ? null : setCloseTarget(null))}
            />
            <View style={styles.confirmCard}>
              <View style={styles.warnIconCircle}>
                <AlertTriangle size={24} color={COLORS.expense} strokeWidth={2.2} />
              </View>
              <Text style={styles.confirmTitle}>Close Account?</Text>
              <Text style={styles.confirmMessage}>
                Are you sure you want to close and delete{' '}
                <Text style={styles.confirmHighlight}>{closeTarget?.name}</Text> (Balance:{' '}
                {formatINR(closeTarget?.balance || 0)})?
              </Text>
              <View style={styles.modalBtnRow}>
                <Pressable
                  onPress={() => setCloseTarget(null)}
                  disabled={closingAccount}
                  style={styles.secondaryBtn}>
                  <Text style={styles.secondaryBtnText}>Cancel</Text>
                </Pressable>
                <Pressable
                  onPress={handleConfirmCloseAccount}
                  disabled={closingAccount}
                  style={[styles.dangerBtn, styles.flexBtn]}>
                  {closingAccount ? (
                    <ActivityIndicator color={COLORS.textOnPrimary} />
                  ) : (
                    <Text style={styles.primaryBtnText}>Close Account</Text>
                  )}
                </Pressable>
              </View>
            </View>
          </View>
        </Modal>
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
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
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
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.primary,
    paddingHorizontal: SPACING.md,
    paddingVertical: 10,
    borderRadius: RADIUS.pill,
  },
  addBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textOnPrimary,
  },
  summaryCard: {
    backgroundColor: COLORS.primaryDark,
    borderRadius: RADIUS.xl,
    padding: SPACING.xl,
    ...SHADOWS.hero,
  },
  summaryTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  summaryEyeBtn: {
    width: 34,
    height: 34,
    borderRadius: RADIUS.pill,
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  summaryLabel: {
    fontSize: 13,
    fontWeight: '500',
    color: 'rgba(255, 255, 255, 0.8)',
  },
  summaryValue: {
    fontSize: 30,
    fontWeight: '800',
    color: COLORS.textOnPrimary,
    letterSpacing: -0.6,
  },
  emptyCard: {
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
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  emptySubtitle: {
    fontSize: 13,
    color: COLORS.textMuted,
    textAlign: 'center',
    lineHeight: 19,
  },
  accountsStrip: {
    gap: SPACING.md,
    paddingRight: SPACING.xs,
  },
  accountCard: {
    width: 168,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    padding: SPACING.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...SHADOWS.card,
  },
  accountCardActive: {
    borderColor: COLORS.primary,
    backgroundColor: COLORS.surfaceTint,
  },
  accountCardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: SPACING.md,
  },
  accountIconBox: {
    width: 36,
    height: 36,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  accountIconBoxActive: {
    backgroundColor: COLORS.primary,
  },
  accountTypeTag: {
    fontSize: 10,
    fontWeight: '700',
    color: COLORS.textMuted,
    backgroundColor: COLORS.surfaceMuted,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADIUS.pill,
  },
  accountName: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginBottom: 4,
  },
  accountBalanceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  accountBalance: {
    flex: 1,
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.primaryDark,
    letterSpacing: -0.3,
  },
  cardEyeBtn: {
    padding: 4,
    borderRadius: RADIUS.pill,
  },
  detailsCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.xl,
    padding: SPACING.xl,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: SPACING.lg,
    ...SHADOWS.card,
  },
  detailsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.sm,
  },
  detailsTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    flex: 1,
  },
  detailsIconWrap: {
    width: 42,
    height: 42,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  detailsMeta: {
    flex: 1,
  },
  detailsTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  detailsType: {
    fontSize: 12,
    color: COLORS.textMuted,
    marginTop: 2,
  },
  detailsBalanceWrap: {
    alignItems: 'flex-end',
  },
  detailsBalanceLabel: {
    fontSize: 11,
    color: COLORS.textMuted,
    fontWeight: '600',
  },
  detailsBalanceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 1,
  },
  detailsBalanceValue: {
    fontSize: 17,
    fontWeight: '800',
    color: COLORS.primaryDark,
  },
  flowRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.background,
    borderRadius: RADIUS.lg,
    padding: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  flowBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  flowIcon: {
    width: 32,
    height: 32,
    borderRadius: RADIUS.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inflowBg: {
    backgroundColor: COLORS.incomeBg,
  },
  outflowBg: {
    backgroundColor: COLORS.expenseBg,
  },
  flowTextWrap: {
    flex: 1,
  },
  flowLabel: {
    fontSize: 11,
    color: COLORS.textMuted,
    fontWeight: '500',
  },
  inflowValue: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.income,
    marginTop: 1,
  },
  outflowValue: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.expense,
    marginTop: 1,
  },
  flowDivider: {
    width: 1,
    height: 28,
    backgroundColor: COLORS.borderStrong,
    marginHorizontal: SPACING.sm,
  },
  txSectionWrap: {
    gap: SPACING.md,
  },
  filterChipsRow: {
    gap: SPACING.sm,
    paddingRight: SPACING.xs,
  },
  filterChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  filterChipActive: {
    backgroundColor: COLORS.primaryLight,
    borderColor: COLORS.primary,
  },
  filterChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  filterChipTextActive: {
    color: COLORS.primaryDark,
    fontWeight: '700',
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
  backdrop: {
    flex: 1,
    backgroundColor: COLORS.overlay,
    justifyContent: 'center',
    alignItems: 'center',
    padding: SPACING.lg,
  },
  modalCard: {
    width: '100%',
    maxWidth: 440,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.xl,
    padding: SPACING.xl,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: SPACING.md,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  modalTitle: {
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
  typeGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.sm,
  },
  typeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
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
  errorText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.expense,
  },
  modalBtnRow: {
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
  pressed: {
    opacity: 0.85,
  },
  confirmCard: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.xl,
    padding: SPACING.xl,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    gap: SPACING.md,
  },
  warnIconCircle: {
    width: 48,
    height: 48,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.expenseBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  confirmMessage: {
    fontSize: 13,
    color: COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 19,
  },
  confirmHighlight: {
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  dangerBtn: {
    backgroundColor: COLORS.expense,
    borderRadius: RADIUS.md,
    paddingVertical: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
