import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  History,
  ListTodo,
  Plus,
  RefreshCw,
  Search,
  X,
} from 'lucide-react-native';

import BottomNavBar from '@/components/dashboard/BottomNavBar';
import AddEditTaskModal from '@/components/todo/AddEditTaskModal';
import ConfirmDeleteModal from '@/components/todo/ConfirmDeleteModal';
import TaskCard from '@/components/todo/TaskCard';
import { COLORS, RADIUS, SHADOWS, SPACING } from '@/constants/dashboardTheme';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import {
  deleteUserTask,
  restoreUserTask,
  subscribeToUserDashboardData,
  syncExpiredTaskStatuses,
  updateUserTaskCompleted,
} from '@/services/firestoreService';
import {
  computeTaskStatus,
  getPendingSectionKey,
  parseTaskDueDateTime,
} from '@/utils/taskUtils';

const PRIORITY_FILTERS = ['All', 'High', 'Medium', 'Low'];
const HISTORY_FILTERS = [
  { id: 'all', label: 'All History' },
  { id: 'completed', label: 'Completed' },
  { id: 'expired', label: 'Expired' },
];

/**
 * Navigo_MT To-Do List Screen with My Tasks, History (Completed + Expired),
 * search & priority filters, and automatic local-time expiry detection.
 */
export default function TodoScreen() {
  const { width } = useWindowDimensions();
  const isWideScreen = width >= 768;
  const { user: authUser } = useAuth();
  const { registerUndo } = useToast();

  const firstName = useMemo(() => {
    const raw = authUser?.displayName?.trim() || authUser?.email?.split('@')[0] || 'there';
    return raw.split(/\s+/)[0];
  }, [authUser]);

  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [retryToken, setRetryToken] = useState(0);
  const [nowTick, setNowTick] = useState(() => new Date());

  const [activeTopTab, setActiveTopTab] = useState('tasks'); // 'tasks' | 'history'
  const [searchQuery, setSearchQuery] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('All');
  const [historyFilter, setHistoryFilter] = useState('all'); // 'all' | 'completed' | 'expired'
  const [toastMessage, setToastMessage] = useState('');

  const [taskModal, setTaskModal] = useState({
    visible: false,
    mode: 'add',
    task: null,
  });
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const toastTimerRef = useRef(null);
  const syncedExpiredRef = useRef(new Set());

  const showToast = useCallback((message) => {
    setToastMessage(message);
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = setTimeout(() => {
      setToastMessage('');
    }, 2600);
  }, []);

  // Re-evaluate expiry every 60 seconds using device local clock
  useEffect(() => {
    const interval = setInterval(() => {
      setNowTick(new Date());
    }, 60 * 1000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (!authUser?.uid) return undefined;

    setLoading(true);
    setErrorMsg('');

    const unsubscribe = subscribeToUserDashboardData(authUser.uid, {
      onTasks: (liveTasks) => {
        setTasks(liveTasks);
        setLoading(false);
      },
      onError: (err) => {
        setErrorMsg(err?.message || 'Unable to load tasks from Firestore.');
        setLoading(false);
      },
    });

    return unsubscribe;
  }, [authUser?.uid, retryToken]);

  const enrichedTasks = useMemo(
    () =>
      tasks.map((task) => ({
        ...task,
        computedStatus: computeTaskStatus(task, nowTick),
      })),
    [tasks, nowTick]
  );

  // Sync newly expired tasks back to Firestore so status stays accurate
  useEffect(() => {
    if (!authUser?.uid || enrichedTasks.length === 0) return;

    const toMarkExpired = enrichedTasks
      .filter(
        (task) =>
          task.computedStatus === 'expired' &&
          task.status !== 'expired' &&
          !syncedExpiredRef.current.has(task.id)
      )
      .map((task) => task.id);

    if (toMarkExpired.length === 0) return;

    toMarkExpired.forEach((id) => syncedExpiredRef.current.add(id));
    syncExpiredTaskStatuses(authUser.uid, toMarkExpired).catch(() => {
      toMarkExpired.forEach((id) => syncedExpiredRef.current.delete(id));
    });
  }, [authUser?.uid, enrichedTasks]);

  const counts = useMemo(
    () =>
      enrichedTasks.reduce(
        (acc, task) => {
          acc.total += 1;
          if (task.computedStatus === 'completed') acc.completed += 1;
          else if (task.computedStatus === 'expired') acc.expired += 1;
          else acc.pending += 1;
          return acc;
        },
        { total: 0, pending: 0, completed: 0, expired: 0 }
      ),
    [enrichedTasks]
  );

  const filteredMyTasks = useMemo(() => {
    const queryLower = searchQuery.trim().toLowerCase();
    return enrichedTasks.filter((task) => {
      if (task.computedStatus === 'completed') return false;
      if (priorityFilter !== 'All' && task.priority !== priorityFilter) return false;
      if (queryLower) {
        const matchesTitle = task.title.toLowerCase().includes(queryLower);
        const matchesDesc = (task.description || '').toLowerCase().includes(queryLower);
        if (!matchesTitle && !matchesDesc) return false;
      }
      return true;
    });
  }, [enrichedTasks, searchQuery, priorityFilter]);

  const groupedMyTasks = useMemo(() => {
    const groups = { overdue: [], today: [], upcoming: [] };
    filteredMyTasks.forEach((task) => {
      const key = getPendingSectionKey(task, nowTick);
      groups[key].push(task);
    });
    return groups;
  }, [filteredMyTasks, nowTick]);

  const completedHistory = useMemo(() => {
    return enrichedTasks
      .filter((task) => task.computedStatus === 'completed')
      .sort((a, b) => {
        const aMs = a.completedAt?.toDate ? a.completedAt.toDate().getTime() : 0;
        const bMs = b.completedAt?.toDate ? b.completedAt.toDate().getTime() : 0;
        return bMs - aMs;
      });
  }, [enrichedTasks]);

  const expiredHistory = useMemo(() => {
    return enrichedTasks
      .filter((task) => task.computedStatus === 'expired')
      .sort((a, b) => {
        const aMs = parseTaskDueDateTime(a.dueDate, a.dueTime, nowTick).getTime();
        const bMs = parseTaskDueDateTime(b.dueDate, b.dueTime, nowTick).getTime();
        return bMs - aMs;
      });
  }, [enrichedTasks, nowTick]);

  const handleToggleComplete = async (task) => {
    if (!authUser?.uid) return;
    const prevCompleted = Boolean(task.isCompleted);
    const nextCompleted = !prevCompleted;
    try {
      await updateUserTaskCompleted(authUser.uid, task.id, nextCompleted);
      registerUndo(
        () => updateUserTaskCompleted(authUser.uid, task.id, prevCompleted),
        nextCompleted ? `Completed "${task.title}"` : `Marked "${task.title}" pending`
      );
    } catch {
      showToast('Could not update task status');
    }
  };

  const handleConfirmDelete = async () => {
    if (!authUser?.uid || !deleteTarget) return;
    const snapshot = { ...deleteTarget };
    setDeleting(true);
    try {
      await deleteUserTask(authUser.uid, snapshot.id);
      registerUndo(
        () => restoreUserTask(authUser.uid, snapshot.id, snapshot),
        `Deleted task: "${snapshot.title}"`
      );
      setDeleteTarget(null);
    } catch {
      showToast('Could not delete task');
    } finally {
      setDeleting(false);
    }
  };

  const handleSelectBottomTab = (tabId) => {
    if (tabId === 'Home') {
      router.replace('/');
      return;
    }
    if (tabId === 'Accounts') {
      router.replace('/accounts');
      return;
    }
    if (tabId === 'Transactions') {
      router.replace('/transactions');
      return;
    }
    if (tabId === 'Analytics') {
      router.replace('/analytics');
      return;
    }
    if (tabId === 'To-Do') return;
    showToast(`${tabId} screen is coming soon`);
  };

  const renderSection = (title, items, emptyMessage) => (
    <View style={styles.sectionBlock}>
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>{title}</Text>
        <View style={styles.sectionCountPill}>
          <Text style={styles.sectionCountText}>{items.length}</Text>
        </View>
      </View>
      {items.length === 0 ? (
        <View style={styles.sectionEmptyCard}>
          <Text style={styles.sectionEmptyText}>{emptyMessage}</Text>
        </View>
      ) : (
        <View style={styles.cardsStack}>
          {items.map((task) => (
            <TaskCard
              key={task.id}
              task={task}
              variant="active"
              onToggleComplete={handleToggleComplete}
              onEdit={(t) => setTaskModal({ visible: true, mode: 'edit', task: t })}
              onDelete={(t) => setDeleteTarget(t)}
            />
          ))}
        </View>
      )}
    </View>
  );

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <View style={styles.root}>
        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={[
            styles.scrollContent,
            isWideScreen && styles.wideScrollContent,
          ]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled">
          {/* Header */}
          <View style={styles.headerRow}>
            <View style={styles.headerTextWrap}>
              <Text style={styles.pageTitle}>My Tasks</Text>
              <Text style={styles.pageSubtitle}>
                Stay organized, {firstName} — every small win counts.
              </Text>
            </View>

            <Pressable
              onPress={() => setTaskModal({ visible: true, mode: 'add', task: null })}
              accessibilityRole="button"
              style={({ pressed }) => [styles.addBtn, pressed && styles.pressed]}>
              <Plus size={16} color={COLORS.textOnPrimary} strokeWidth={2.4} />
              <Text style={styles.addBtnText}>Add Task</Text>
            </Pressable>
          </View>

          {/* 4 Summary Cards */}
          <View style={styles.summaryGrid}>
            <View style={styles.summaryCard}>
              <View style={[styles.summaryIcon, styles.neutralBg]}>
                <ListTodo size={15} color={COLORS.primaryDark} strokeWidth={2.2} />
              </View>
              <Text style={styles.summaryCount}>{counts.total}</Text>
              <Text style={styles.summaryLabel}>Total Tasks</Text>
            </View>

            <View style={styles.summaryCard}>
              <View style={[styles.summaryIcon, styles.warningBg]}>
                <Clock size={15} color={COLORS.warning} strokeWidth={2.2} />
              </View>
              <Text style={[styles.summaryCount, styles.warningText]}>{counts.pending}</Text>
              <Text style={styles.summaryLabel}>Pending</Text>
            </View>

            <View style={styles.summaryCard}>
              <View style={[styles.summaryIcon, styles.incomeBg]}>
                <CheckCircle2 size={15} color={COLORS.income} strokeWidth={2.2} />
              </View>
              <Text style={[styles.summaryCount, styles.incomeText]}>{counts.completed}</Text>
              <Text style={styles.summaryLabel}>Completed</Text>
            </View>

            <View style={styles.summaryCard}>
              <View style={[styles.summaryIcon, styles.expenseBg]}>
                <AlertTriangle size={15} color={COLORS.expense} strokeWidth={2.2} />
              </View>
              <Text style={[styles.summaryCount, styles.expenseText]}>{counts.expired}</Text>
              <Text style={styles.summaryLabel}>Expired</Text>
            </View>
          </View>

          {/* Top Navigation Tabs: My Tasks | History */}
          <View style={styles.tabBar}>
            <Pressable
              onPress={() => setActiveTopTab('tasks')}
              style={[styles.tabBtn, activeTopTab === 'tasks' && styles.tabBtnActive]}>
              <ListTodo
                size={15}
                color={activeTopTab === 'tasks' ? COLORS.primaryDark : COLORS.textMuted}
                strokeWidth={2.2}
              />
              <Text
                style={[styles.tabText, activeTopTab === 'tasks' && styles.tabTextActive]}>
                My Tasks
              </Text>
            </Pressable>

            <Pressable
              onPress={() => setActiveTopTab('history')}
              style={[styles.tabBtn, activeTopTab === 'history' && styles.tabBtnActive]}>
              <History
                size={15}
                color={activeTopTab === 'history' ? COLORS.primaryDark : COLORS.textMuted}
                strokeWidth={2.2}
              />
              <Text
                style={[styles.tabText, activeTopTab === 'history' && styles.tabTextActive]}>
                History ({counts.completed + counts.expired})
              </Text>
            </Pressable>
          </View>

          {loading ? (
            <View style={styles.stateCard}>
              <ActivityIndicator size="small" color={COLORS.primary} />
              <Text style={styles.stateSubtitle}>Loading your tasks...</Text>
            </View>
          ) : errorMsg ? (
            <View style={styles.stateCard}>
              <Text style={styles.errorTitle}>Could not load tasks</Text>
              <Text style={styles.stateSubtitle}>{errorMsg}</Text>
              <Pressable
                onPress={() => setRetryToken((prev) => prev + 1)}
                style={({ pressed }) => [styles.retryBtn, pressed && styles.pressed]}>
                <RefreshCw size={14} color={COLORS.textOnPrimary} strokeWidth={2.2} />
                <Text style={styles.retryText}>Retry</Text>
              </Pressable>
            </View>
          ) : activeTopTab === 'tasks' ? (
            <View style={styles.tabContent}>
              {/* Search Bar */}
              <View style={styles.searchWrap}>
                <Search size={16} color={COLORS.textMuted} strokeWidth={2} />
                <TextInput
                  value={searchQuery}
                  onChangeText={setSearchQuery}
                  placeholder="Search tasks by title or note..."
                  placeholderTextColor={COLORS.textMuted}
                  style={styles.searchInput}
                />
                {!!searchQuery && (
                  <Pressable onPress={() => setSearchQuery('')} accessibilityLabel="Clear search">
                    <X size={16} color={COLORS.textMuted} strokeWidth={2} />
                  </Pressable>
                )}
              </View>

              {/* Priority Filter Chips */}
              <View style={styles.filterRow}>
                {PRIORITY_FILTERS.map((item) => {
                  const active = priorityFilter === item;
                  return (
                    <Pressable
                      key={item}
                      onPress={() => setPriorityFilter(item)}
                      style={[styles.filterChip, active && styles.filterChipActive]}>
                      <Text
                        style={[
                          styles.filterChipText,
                          active && styles.filterChipTextActive,
                        ]}>
                        {item}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              {renderSection(
                'Today',
                groupedMyTasks.today,
                'No tasks due today. Tap + Add Task to plan your day.'
              )}

              {renderSection(
                'Upcoming',
                groupedMyTasks.upcoming,
                'No upcoming tasks scheduled.'
              )}

              {renderSection(
                'Overdue',
                groupedMyTasks.overdue,
                'Great job — no overdue tasks!'
              )}
            </View>
          ) : (
            <View style={styles.tabContent}>
              {/* History Filter Chips */}
              <View style={styles.filterRow}>
                {HISTORY_FILTERS.map((item) => {
                  const active = historyFilter === item.id;
                  return (
                    <Pressable
                      key={item.id}
                      onPress={() => setHistoryFilter(item.id)}
                      style={[styles.filterChip, active && styles.filterChipActive]}>
                      <Text
                        style={[
                          styles.filterChipText,
                          active && styles.filterChipTextActive,
                        ]}>
                        {item.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              {/* A. Completed Tasks */}
              {(historyFilter === 'all' || historyFilter === 'completed') && (
                <View style={styles.sectionBlock}>
                  <View style={styles.sectionHeader}>
                    <Text style={styles.sectionTitle}>Completed Tasks</Text>
                    <View style={[styles.sectionCountPill, styles.incomeBg]}>
                      <Text style={[styles.sectionCountText, styles.incomeText]}>
                        {completedHistory.length}
                      </Text>
                    </View>
                  </View>

                  {completedHistory.length === 0 ? (
                    <View style={styles.sectionEmptyCard}>
                      <Text style={styles.sectionEmptyText}>
                        No completed tasks yet. Check off a task to see it here.
                      </Text>
                    </View>
                  ) : (
                    <View style={styles.cardsStack}>
                      {completedHistory.map((task) => (
                        <TaskCard
                          key={task.id}
                          task={task}
                          variant="completed"
                          onDelete={(t) => setDeleteTarget(t)}
                        />
                      ))}
                    </View>
                  )}
                </View>
              )}

              {/* B. Expired Tasks */}
              {(historyFilter === 'all' || historyFilter === 'expired') && (
                <View style={styles.sectionBlock}>
                  <View style={styles.sectionHeader}>
                    <Text style={styles.sectionTitle}>Expired Tasks</Text>
                    <View style={[styles.sectionCountPill, styles.expenseBg]}>
                      <Text style={[styles.sectionCountText, styles.expenseText]}>
                        {expiredHistory.length}
                      </Text>
                    </View>
                  </View>

                  {expiredHistory.length === 0 ? (
                    <View style={styles.sectionEmptyCard}>
                      <Text style={styles.sectionEmptyText}>
                        No expired incomplete tasks.
                      </Text>
                    </View>
                  ) : (
                    <View style={styles.cardsStack}>
                      {expiredHistory.map((task) => (
                        <TaskCard
                          key={task.id}
                          task={task}
                          variant="expired"
                          onReopen={(t) =>
                            setTaskModal({ visible: true, mode: 'reopen', task: t })
                          }
                          onToggleComplete={handleToggleComplete}
                          onDelete={(t) => setDeleteTarget(t)}
                        />
                      ))}
                    </View>
                  )}
                </View>
              )}
            </View>
          )}
        </ScrollView>

        {!!toastMessage && (
          <View style={styles.toastWrapper} pointerEvents="none">
            <View style={styles.toastPill}>
              <Text style={styles.toastText}>{toastMessage}</Text>
            </View>
          </View>
        )}

        <BottomNavBar activeTab="To-Do" onSelectTab={handleSelectBottomTab} />

        <AddEditTaskModal
          visible={taskModal.visible}
          mode={taskModal.mode}
          initialTask={taskModal.task}
          uid={authUser?.uid}
          onClose={() => setTaskModal({ visible: false, mode: 'add', task: null })}
          onSuccess={(msg, undoFn) => {
            if (typeof undoFn === 'function') registerUndo(undoFn, msg);
          }}
        />

        <ConfirmDeleteModal
          visible={Boolean(deleteTarget)}
          taskTitle={deleteTarget?.title || ''}
          deleting={deleting}
          onCancel={() => setDeleteTarget(null)}
          onConfirm={handleConfirmDelete}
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
    gap: SPACING.sm,
    paddingVertical: SPACING.xs,
  },
  headerTextWrap: {
    flex: 1,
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
  summaryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.sm,
  },
  summaryCard: {
    width: '48.5%',
    flexGrow: 1,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    padding: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 3,
    ...SHADOWS.card,
  },
  summaryIcon: {
    width: 28,
    height: 28,
    borderRadius: RADIUS.sm,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  neutralBg: {
    backgroundColor: COLORS.primaryLight,
  },
  warningBg: {
    backgroundColor: COLORS.warningBg,
  },
  incomeBg: {
    backgroundColor: COLORS.incomeBg,
  },
  expenseBg: {
    backgroundColor: COLORS.expenseBg,
  },
  summaryCount: {
    fontSize: 20,
    fontWeight: '800',
    color: COLORS.textPrimary,
    letterSpacing: -0.3,
  },
  warningText: {
    color: COLORS.warning,
  },
  incomeText: {
    color: COLORS.income,
  },
  expenseText: {
    color: COLORS.expense,
  },
  summaryLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.textMuted,
  },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: RADIUS.lg,
    padding: 4,
    gap: 4,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  tabBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: RADIUS.md,
  },
  tabBtnActive: {
    backgroundColor: COLORS.surface,
    ...SHADOWS.card,
  },
  tabText: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textMuted,
  },
  tabTextActive: {
    color: COLORS.primaryDark,
    fontWeight: '700',
  },
  tabContent: {
    gap: SPACING.lg,
  },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.md,
    paddingHorizontal: SPACING.md,
    paddingVertical: 4,
    ...SHADOWS.card,
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    color: COLORS.textPrimary,
    paddingVertical: 8,
  },
  filterRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  filterChip: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
  },
  filterChipActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  filterChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  filterChipTextActive: {
    color: COLORS.textOnPrimary,
    fontWeight: '700',
  },
  sectionBlock: {
    gap: SPACING.sm,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  sectionCountPill: {
    backgroundColor: COLORS.primaryLight,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: RADIUS.pill,
  },
  sectionCountText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.primaryDark,
  },
  cardsStack: {
    gap: SPACING.sm,
  },
  sectionEmptyCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    padding: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  sectionEmptyText: {
    fontSize: 12,
    color: COLORS.textMuted,
    textAlign: 'center',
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
  errorTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.expense,
  },
  stateSubtitle: {
    fontSize: 12,
    color: COLORS.textMuted,
    textAlign: 'center',
  },
  retryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.primary,
    paddingHorizontal: SPACING.lg,
    paddingVertical: 10,
    borderRadius: RADIUS.pill,
  },
  retryText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textOnPrimary,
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
