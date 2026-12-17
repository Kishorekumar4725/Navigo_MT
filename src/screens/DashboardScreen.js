import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { ChevronRight, TrendingUp } from 'lucide-react-native';

import AccountsSection from '@/components/dashboard/AccountsSection';
import BalanceCard from '@/components/dashboard/BalanceCard';
import BottomNavBar from '@/components/dashboard/BottomNavBar';
import DashboardHeader from '@/components/dashboard/DashboardHeader';
import MonthlyExpenseChart from '@/components/dashboard/MonthlyExpenseChart';
import QuickActionModal from '@/components/dashboard/QuickActionModal';
import QuickActions from '@/components/dashboard/QuickActions';
import TodayTasks from '@/components/dashboard/TodayTasks';
import { COLORS, RADIUS, SHADOWS, SPACING } from '@/constants/dashboardTheme';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import {
  addUserTask,
  deleteUserTask,
  recordUserTransaction,
  revertUserTransaction,
  subscribeToUserDashboardData,
  updateUserTaskCompleted,
} from '@/services/firestoreService';
import {
  buildMonthlyExpenseSeries,
  computeIncomeAndExpenseTotals,
} from '@/utils/dashboardAnalytics';
import { formatINR } from '@/utils/formatters';

/**
 * Navigo_MT Dashboard Screen
 * Live Firestore-backed overview for balances, accounts, monthly expenses, transactions, and tasks.
 */
export default function DashboardScreen() {
  const { width } = useWindowDimensions();
  const isWideScreen = width >= 768;
  const { user: authUser, logout } = useAuth();
  const { registerUndo } = useToast();

  const activeUser = useMemo(() => {
    const displayName =
      authUser?.displayName?.trim() ||
      authUser?.email?.split('@')[0] ||
      'User';
    const parts = displayName.split(/\s+/).filter(Boolean);
    const initials =
      parts.length >= 2
        ? `${parts[0][0]}${parts[1][0]}`.toUpperCase()
        : displayName.slice(0, 2).toUpperCase();

    return {
      name: displayName,
      firstName: parts[0] || displayName,
      initials,
      email: authUser?.email || '',
    };
  }, [authUser]);

  const [hideBalance, setHideBalance] = useState(true);
  const [accounts, setAccounts] = useState([]);
  const [selectedAccountId, setSelectedAccountId] = useState(null);
  const [transactions, setTransactions] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [notificationsRead, setNotificationsRead] = useState(false);
  const [activeTab, setActiveTab] = useState('Home');
  const [modalState, setModalState] = useState({ visible: false, mode: 'expense' });
  const [toastMessage, setToastMessage] = useState('');

  const toastTimerRef = useRef(null);

  useEffect(() => {
    if (!authUser?.uid) return undefined;

    const unsubscribe = subscribeToUserDashboardData(authUser.uid, {
      onAccounts: (liveAccounts) => {
        setAccounts(liveAccounts);
        setSelectedAccountId((prevId) => {
          if (prevId && liveAccounts.some((acc) => acc.id === prevId)) {
            return prevId;
          }
          return liveAccounts[0]?.id || null;
        });
      },
      onTasks: (liveTasks) => {
        setTasks(liveTasks);
      },
      onTransactions: (liveTransactions) => {
        setTransactions(liveTransactions);
      },
      onError: () => {
        showToast('Unable to sync live data from Firestore');
      },
    });

    return unsubscribe;
  }, [authUser?.uid]);

  const totalBalance = useMemo(
    () => accounts.reduce((sum, account) => sum + account.balance, 0),
    [accounts]
  );

  const summary = useMemo(
    () => computeIncomeAndExpenseTotals(transactions),
    [transactions]
  );

  const monthlyExpenses = useMemo(
    () => buildMonthlyExpenseSeries(transactions, 6),
    [transactions]
  );

  const notifications = useMemo(
    () =>
      tasks
        .filter((task) => !task.completed)
        .slice(0, 5)
        .map((task) => {
          const scheduleLabel =
            [task.dueDate, task.dueTime].filter(Boolean).join(' • ') || 'Today';
          return {
            id: `notif-${task.id}`,
            title: `${task.priority} Priority Task`,
            message: `${task.title} (${scheduleLabel})`,
            time: scheduleLabel,
            unread: !notificationsRead,
          };
        }),
    [tasks, notificationsRead]
  );

  const unreadNotifications = useMemo(
    () => notifications.filter((item) => item.unread).length,
    [notifications]
  );

  const showToast = (message) => {
    setToastMessage(message);
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = setTimeout(() => {
      setToastMessage('');
    }, 2400);
  };

  const handleToggleTask = (taskId) => {
    const currentTask = tasks.find((task) => task.id === taskId);
    const prevCompleted = Boolean(currentTask?.completed);
    const nextCompleted = !prevCompleted;

    setTasks((prev) =>
      prev.map((task) =>
        task.id === taskId ? { ...task, completed: nextCompleted } : task
      )
    );

    if (authUser?.uid) {
      updateUserTaskCompleted(authUser.uid, taskId, nextCompleted)
        .then(() => {
          registerUndo(
            () => updateUserTaskCompleted(authUser.uid, taskId, prevCompleted),
            nextCompleted
              ? `Completed "${currentTask?.title || 'Task'}"`
              : `Reopened "${currentTask?.title || 'Task'}"`
          );
        })
        .catch(() => {});
    }
  };

  const handleSelectAccount = (account) => {
    setSelectedAccountId(account.id);
    router.replace({ pathname: '/accounts', params: { accountId: account.id } });
  };

  const handleSelectTab = (tabId) => {
    if (tabId === 'Accounts') {
      router.replace('/accounts');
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
    setActiveTab(tabId);
    if (tabId !== 'Home') {
      showToast(`${tabId} screen is coming soon`);
      setTimeout(() => setActiveTab('Home'), 350);
    }
  };

  const openModal = (mode) => {
    setModalState({ visible: true, mode });
  };

  const closeModal = () => {
    setModalState((prev) => ({ ...prev, visible: false }));
  };

  const handleMarkNotificationsRead = () => {
    setNotificationsRead(true);
    closeModal();
    showToast('All notifications marked as read');
  };

  const handleLogout = async () => {
    closeModal();
    try {
      await logout();
    } catch {
      showToast('Unable to sign out right now');
    }
  };

  const handleSubmitQuickAction = async (payload) => {
    const nowId = String(Date.now());

    if (payload.mode === 'task') {
      const optimisticId = `task-${nowId}`;
      const newTask = {
        id: optimisticId,
        title: payload.title,
        dueDate: payload.dueDate || '',
        dueTime: payload.dueTime || '',
        priority: payload.priority,
        completed: false,
      };
      setTasks((prev) => [newTask, ...prev]);
      setNotificationsRead(false);

      if (authUser?.uid) {
        try {
          const savedId = await addUserTask(authUser.uid, newTask);
          setTasks((prev) =>
            prev.map((task) => (task.id === optimisticId ? { ...task, id: savedId } : task))
          );
          registerUndo(
            () => deleteUserTask(authUser.uid, savedId),
            `Added task: "${payload.title}"`
          );
        } catch {
          showToast('Could not save task to Firestore');
        }
      }
      return;
    }

    if (payload.mode === 'transfer') {
      const fromAcc = accounts.find((a) => a.id === payload.fromAccountId);
      const toAcc = accounts.find((a) => a.id === payload.toAccountId);
      if (!fromAcc || !toAcc) return;

      if (payload.amount > (Number(fromAcc.balance) || 0)) {
        showToast(
          `Insufficient balance in ${fromAcc.name} (Available: ${formatINR(fromAcc.balance)})`
        );
        return;
      }

      const prevFromBalance = Number(fromAcc.balance) || 0;
      const prevToBalance = Number(toAcc.balance) || 0;
      const nextFromBalance = prevFromBalance - payload.amount;
      const nextToBalance = prevToBalance + payload.amount;

      if (authUser?.uid) {
        try {
          const txId = await recordUserTransaction(authUser.uid, {
            title: `Transfer to ${toAcc.name}`,
            category: 'Transfer',
            accountName: fromAcc.name,
            accountId: fromAcc.id,
            toAccountName: toAcc.name,
            toAccountId: toAcc.id,
            amount: payload.amount,
            type: 'transfer',
            icon: 'transfer',
            accountUpdates: [
              { id: fromAcc.id, balance: nextFromBalance },
              { id: toAcc.id, balance: nextToBalance },
            ],
          });
          registerUndo(
            () =>
              revertUserTransaction(authUser.uid, txId, [
                { id: fromAcc.id, balance: prevFromBalance },
                { id: toAcc.id, balance: prevToBalance },
              ]),
            `Transferred ${formatINR(payload.amount)} from ${fromAcc.name} to ${toAcc.name}`
          );
        } catch {
          showToast('Could not save transfer to Firestore');
          return;
        }
      }

      return;
    }

    const targetAccount = accounts.find((a) => a.id === payload.accountId);
    if (!targetAccount) return;

    const isIncome = payload.mode === 'income';
    if (!isIncome && payload.amount > (Number(targetAccount.balance) || 0)) {
      showToast(
        `Insufficient balance in ${targetAccount.name} (Available: ${formatINR(targetAccount.balance)})`
      );
      return;
    }

    const prevBalance = Number(targetAccount.balance) || 0;
    const nextBalance = isIncome
      ? prevBalance + payload.amount
      : prevBalance - payload.amount;

    if (authUser?.uid) {
      try {
        const txId = await recordUserTransaction(authUser.uid, {
          title: payload.title,
          category: isIncome ? 'Income' : 'Expense',
          accountName: targetAccount.name,
          accountId: targetAccount.id,
          amount: payload.amount,
          type: isIncome ? 'income' : 'expense',
          icon: isIncome ? 'briefcase' : 'receipt',
          accountUpdates: [{ id: targetAccount.id, balance: nextBalance }],
        });
        registerUndo(
          () =>
            revertUserTransaction(authUser.uid, txId, [
              { id: targetAccount.id, balance: prevBalance },
            ]),
          `${isIncome ? 'Income' : 'Expense'} ${formatINR(payload.amount)} • ${payload.title}`
        );
      } catch {
        showToast('Could not save transaction to Firestore');
        return;
      }
    }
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
          <DashboardHeader
            user={activeUser}
            unreadCount={unreadNotifications}
            onPressProfile={() => openModal('profile')}
            onPressNotifications={() => openModal('notifications')}
          />

          <BalanceCard
            totalBalance={totalBalance}
            totalIncome={summary.totalIncome}
            totalExpense={summary.totalExpense}
            hideBalance={hideBalance}
            onToggleHideBalance={() => setHideBalance((prev) => !prev)}
          />

          <QuickActions onActionPress={openModal} />

          <Pressable
            onPress={() => router.push('/wealth')}
            accessibilityRole="button"
            style={({ pressed }) => [styles.wealthCard, pressed && styles.wealthCardPressed]}>
            <View style={styles.wealthIconBox}>
              <TrendingUp size={18} color={COLORS.primaryDark} strokeWidth={2.2} />
            </View>
            <View style={styles.wealthTextWrap}>
              <Text style={styles.wealthTitle}>Investments, SIPs, Debt &amp; Net Worth</Text>
              <Text style={styles.wealthSubtitle}>
                Track stocks, mutual funds, loans, lending &amp; net worth
              </Text>
            </View>
            <ChevronRight size={18} color={COLORS.primary} strokeWidth={2.3} />
          </Pressable>

          <AccountsSection
            accounts={accounts}
            selectedAccountId={selectedAccountId}
            onSelectAccount={handleSelectAccount}
            onPressManage={() => router.replace('/accounts')}
          />

          <MonthlyExpenseChart
            data={monthlyExpenses}
          />

          <TodayTasks
            tasks={tasks}
            onToggleTask={handleToggleTask}
            onPressAddTask={() => openModal('task')}
          />
        </ScrollView>

        {!!toastMessage && (
          <View style={styles.toastWrapper} pointerEvents="none">
            <View style={styles.toastPill}>
              <Text style={styles.toastText}>{toastMessage}</Text>
            </View>
          </View>
        )}

        <BottomNavBar activeTab={activeTab} onSelectTab={handleSelectTab} />

        <QuickActionModal
          visible={modalState.visible}
          mode={modalState.mode}
          accounts={accounts}
          notifications={notifications}
          user={activeUser}
          onClose={closeModal}
          onSubmitAction={handleSubmitQuickAction}
          onMarkNotificationsRead={handleMarkNotificationsRead}
          onLogout={handleLogout}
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
    gap: SPACING.xl,
  },
  wideScrollContent: {
    maxWidth: 680,
    width: '100%',
    alignSelf: 'center',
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
  wealthCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    backgroundColor: COLORS.surfaceTint,
    borderRadius: RADIUS.lg,
    padding: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.primarySoft,
    ...SHADOWS.card,
  },
  wealthCardPressed: {
    opacity: 0.85,
  },
  wealthIconBox: {
    width: 38,
    height: 38,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  wealthTextWrap: {
    flex: 1,
  },
  wealthTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.primaryDark,
  },
  wealthSubtitle: {
    fontSize: 11,
    color: COLORS.textMuted,
    marginTop: 1,
  },
});
