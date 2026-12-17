import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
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
import { Calendar, ChevronRight, Eye, EyeOff, RefreshCw, TrendingUp, X } from 'lucide-react-native';

import BudgetManagerSection from '@/components/analytics/BudgetManagerSection';
import CategoryDoughnutChart from '@/components/analytics/CategoryDoughnutChart';
import FinancialHealthCard from '@/components/analytics/FinancialHealthCard';
import IncomeExpenseChart from '@/components/analytics/IncomeExpenseChart';
import MoneySavingTechniquesSection from '@/components/analytics/MoneySavingTechniquesSection';
import MonthlySavingsPlanCard from '@/components/analytics/MonthlySavingsPlanCard';
import SavingsAdvisorSection from '@/components/analytics/SavingsAdvisorSection';
import SavingsGoalsSection from '@/components/analytics/SavingsGoalsSection';
import SummaryMetricsGrid from '@/components/analytics/SummaryMetricsGrid';
import BottomNavBar from '@/components/dashboard/BottomNavBar';
import { COLORS, RADIUS, SHADOWS, SPACING } from '@/constants/dashboardTheme';
import { useAuth } from '@/context/AuthContext';
import {
  subscribeToAnalyticsExtras,
  subscribeToUserDashboardData,
} from '@/services/firestoreService';
import {
  analyzeExpenseCategories,
  buildIncomeExpenseSeries,
  computeFinancialHealthScore,
  computePeriodSummary,
  detectSpendingPatterns,
  filterTransactionsByRange,
  generateMonthlySavingsPlan,
  generatePersonalSavingsAdvice,
  getDateRangeForFilter,
} from '@/utils/analyticsEngine';

const DATE_FILTERS = [
  { id: 'weekly', label: 'Weekly' },
  { id: 'monthly', label: 'Monthly' },
  { id: '3months', label: '3 Months' },
  { id: '6months', label: '6 Months' },
  { id: 'yearly', label: 'Yearly' },
  { id: 'custom', label: 'Custom' },
];

const SECTION_TABS = [
  { id: 'overview', label: 'Overview' },
  { id: 'advisor', label: 'Advisor & Plan' },
  { id: 'planning', label: 'Budgets & Goals' },
  { id: 'all', label: 'All' },
];

/**
 * Navigo_MT Smart Financial Analytics & Savings Advisor Screen.
 */
export default function AnalyticsScreen() {
  const { width } = useWindowDimensions();
  const isWideScreen = width >= 768;
  const { user: authUser } = useAuth();

  const [accounts, setAccounts] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [budgets, setBudgets] = useState([]);
  const [goals, setGoals] = useState([]);
  const [challenges, setChallenges] = useState([]);

  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [retryToken, setRetryToken] = useState(0);

  const [dateFilter, setDateFilter] = useState('monthly');
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');
  const [customModalVisible, setCustomModalVisible] = useState(false);
  const [draftStart, setDraftStart] = useState('');
  const [draftEnd, setDraftEnd] = useState('');

  const [chartViewMode, setChartViewMode] = useState('monthly');
  const [activeSection, setActiveSection] = useState('overview');
  const [hideBalance, setHideBalance] = useState(false);
  const [toastMessage, setToastMessage] = useState('');

  const toastTimerRef = useRef(null);

  const showToast = useCallback((message) => {
    setToastMessage(message);
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = setTimeout(() => {
      setToastMessage('');
    }, 2600);
  }, []);

  useEffect(() => {
    if (!authUser?.uid) return undefined;

    setLoading(true);
    setErrorMsg('');

    let accountsReady = false;
    let txReady = false;
    const checkReady = () => {
      if (accountsReady && txReady) setLoading(false);
    };

    const unsubCore = subscribeToUserDashboardData(authUser.uid, {
      onAccounts: (liveAccounts) => {
        setAccounts(liveAccounts);
        accountsReady = true;
        checkReady();
      },
      onTransactions: (liveTransactions) => {
        setTransactions(liveTransactions);
        txReady = true;
        checkReady();
      },
      onError: (err) => {
        setErrorMsg(err?.message || 'Unable to load analytics data from Firestore.');
        setLoading(false);
      },
    });

    const unsubExtras = subscribeToAnalyticsExtras(authUser.uid, {
      onBudgets: setBudgets,
      onGoals: setGoals,
      onChallenges: setChallenges,
      onError: () => {},
    });

    return () => {
      unsubCore();
      unsubExtras();
    };
  }, [authUser?.uid, retryToken]);

  const { start, end, prevStart, prevEnd } = useMemo(
    () => getDateRangeForFilter(dateFilter, customStart, customEnd),
    [dateFilter, customStart, customEnd]
  );

  const currentPeriodTxs = useMemo(
    () => filterTransactionsByRange(transactions, start, end),
    [transactions, start, end]
  );

  const prevPeriodTxs = useMemo(
    () => filterTransactionsByRange(transactions, prevStart, prevEnd),
    [transactions, prevStart, prevEnd]
  );

  const summary = useMemo(
    () => computePeriodSummary(currentPeriodTxs, accounts),
    [currentPeriodTxs, accounts]
  );

  const incomeExpenseAnalysis = useMemo(
    () => buildIncomeExpenseSeries(transactions, chartViewMode),
    [transactions, chartViewMode]
  );

  const categoryAnalysis = useMemo(
    () => analyzeExpenseCategories(currentPeriodTxs, prevPeriodTxs),
    [currentPeriodTxs, prevPeriodTxs]
  );

  const patterns = useMemo(
    () => detectSpendingPatterns(currentPeriodTxs, prevPeriodTxs, summary.totalIncome),
    [currentPeriodTxs, prevPeriodTxs, summary.totalIncome]
  );

  const advice = useMemo(
    () =>
      generatePersonalSavingsAdvice(
        summary,
        categoryAnalysis,
        patterns,
        currentPeriodTxs
      ),
    [summary, categoryAnalysis, patterns, currentPeriodTxs]
  );

  const monthlyPlan = useMemo(
    () =>
      generateMonthlySavingsPlan(
        summary,
        categoryAnalysis.categories,
        advice.recommendations
      ),
    [summary, categoryAnalysis.categories, advice.recommendations]
  );

  const healthScore = useMemo(
    () =>
      computeFinancialHealthScore({
        summary,
        budgets,
        categories: categoryAnalysis.categories,
        currentTransactions: currentPeriodTxs,
        savingsGoals: goals,
      }),
    [summary, budgets, categoryAnalysis.categories, currentPeriodTxs, goals]
  );

  const handleSelectDateFilter = (id) => {
    if (id === 'custom') {
      setDraftStart(customStart);
      setDraftEnd(customEnd);
      setCustomModalVisible(true);
      return;
    }
    setDateFilter(id);
  };

  const handleApplyCustomDates = () => {
    setCustomStart(draftStart.trim());
    setCustomEnd(draftEnd.trim());
    setDateFilter('custom');
    setCustomModalVisible(false);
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
    if (tabId === 'To-Do') {
      router.replace('/todo');
      return;
    }
  };

  const showOverview = activeSection === 'overview' || activeSection === 'all';
  const showAdvisor = activeSection === 'advisor' || activeSection === 'all';
  const showPlanning = activeSection === 'planning' || activeSection === 'all';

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
            <View style={styles.headerTextWrap}>
              <Text style={styles.pageTitle}>Financial Analytics</Text>
              <Text style={styles.pageSubtitle}>
                Understand your money. Improve your financial habits.
              </Text>
            </View>
          </View>

          {/* Date Range Filter */}
          <Pressable
            onPress={() => router.push('/wealth')}
            style={({ pressed }) => [styles.wealthBanner, pressed && styles.pressed]}>
            <View style={styles.wealthBannerIcon}>
              <TrendingUp size={18} color={COLORS.primaryDark} strokeWidth={2.2} />
            </View>
            <View style={styles.wealthBannerText}>
              <Text style={styles.wealthBannerTitle}>Investments, SIPs, Debt &amp; Net Worth</Text>
              <Text style={styles.wealthBannerSub}>
                Track stocks, mutual funds, loans, lending &amp; net worth
              </Text>
            </View>
            <ChevronRight size={18} color={COLORS.primary} strokeWidth={2.3} />
          </Pressable>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.filterStrip}>
            {DATE_FILTERS.map((item) => {
              const active = dateFilter === item.id;
              return (
                <Pressable
                  key={item.id}
                  onPress={() => handleSelectDateFilter(item.id)}
                  style={[styles.filterChip, active && styles.filterChipActive]}>
                  {item.id === 'custom' && (
                    <Calendar
                      size={12}
                      color={active ? COLORS.primaryDark : COLORS.textMuted}
                      strokeWidth={2.2}
                    />
                  )}
                  <Text style={[styles.filterChipText, active && styles.filterChipTextActive]}>
                    {item.label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          {/* Section Switcher */}
          <View style={styles.sectionTabsRow}>
            {SECTION_TABS.map((tab) => {
              const active = activeSection === tab.id;
              return (
                <Pressable
                  key={tab.id}
                  onPress={() => setActiveSection(tab.id)}
                  style={[styles.sectionTab, active && styles.sectionTabActive]}>
                  <Text style={[styles.sectionTabText, active && styles.sectionTabTextActive]}>
                    {tab.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {loading ? (
            <View style={styles.stateCard}>
              <ActivityIndicator size="small" color={COLORS.primary} />
              <Text style={styles.stateSub}>Analyzing your Firestore transactions...</Text>
            </View>
          ) : errorMsg ? (
            <View style={styles.stateCard}>
              <Text style={styles.errorTitle}>Could not load analytics</Text>
              <Text style={styles.stateSub}>{errorMsg}</Text>
              <Pressable
                onPress={() => setRetryToken((prev) => prev + 1)}
                style={styles.retryBtn}>
                <RefreshCw size={14} color={COLORS.textOnPrimary} strokeWidth={2.2} />
                <Text style={styles.retryText}>Retry</Text>
              </Pressable>
            </View>
          ) : (
            <>
              {showOverview && (
                <>
                  <SummaryMetricsGrid summary={summary} />
                  <FinancialHealthCard health={healthScore} />
                  <IncomeExpenseChart
                    analysis={incomeExpenseAnalysis}
                    viewMode={chartViewMode}
                    onChangeViewMode={setChartViewMode}
                    hideBalance={false}
                  />
                  <CategoryDoughnutChart
                    categoryAnalysis={categoryAnalysis}
                    hideBalance={false}
                  />
                </>
              )}

              {showAdvisor && (
                <>
                  <SavingsAdvisorSection
                    patterns={patterns}
                    advice={advice}
                    hideBalance={false}
                  />
                  <MonthlySavingsPlanCard
                    plan={monthlyPlan}
                    hideBalance={false}
                    onPlanAction={showToast}
                  />
                  <MoneySavingTechniquesSection
                    uid={authUser?.uid}
                    summary={summary}
                    categories={categoryAnalysis.categories}
                    challenges={challenges}
                    hideBalance={false}
                    onToast={showToast}
                  />
                </>
              )}

              {showPlanning && (
                <>
                  <BudgetManagerSection
                    uid={authUser?.uid}
                    budgets={budgets}
                    categories={categoryAnalysis.categories}
                    hideBalance={false}
                    onToast={showToast}
                  />
                  <SavingsGoalsSection
                    uid={authUser?.uid}
                    goals={goals}
                    currentMonthlySavings={summary.savingsAmount}
                    hideBalance={false}
                    onToast={showToast}
                  />
                </>
              )}
            </>
          )}
        </ScrollView>

        {!!toastMessage && (
          <View style={styles.toastWrapper} pointerEvents="none">
            <View style={styles.toastPill}>
              <Text style={styles.toastText}>{toastMessage}</Text>
            </View>
          </View>
        )}

        <BottomNavBar activeTab="Analytics" onSelectTab={handleSelectBottomTab} />

        {/* Custom Date Range Modal */}
        <Modal
          visible={customModalVisible}
          transparent
          animationType="fade"
          onRequestClose={() => setCustomModalVisible(false)}>
          <View style={styles.backdrop}>
            <Pressable
              style={StyleSheet.absoluteFill}
              onPress={() => setCustomModalVisible(false)}
            />
            <View style={styles.modalCard}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>Custom Date Range</Text>
                <Pressable
                  onPress={() => setCustomModalVisible(false)}
                  style={styles.closeBtn}>
                  <X size={18} color={COLORS.textSecondary} />
                </Pressable>
              </View>

              <Text style={styles.fieldLabel}>Start Date (e.g. 01 Dec 2026 or 2026-12-01)</Text>
              <TextInput
                value={draftStart}
                onChangeText={setDraftStart}
                placeholder="01 Dec 2026"
                placeholderTextColor={COLORS.textMuted}
                style={styles.input}
              />

              <Text style={styles.fieldLabel}>End Date (e.g. 09 Dec 2026 or 2026-12-09)</Text>
              <TextInput
                value={draftEnd}
                onChangeText={setDraftEnd}
                placeholder="09 Dec 2026"
                placeholderTextColor={COLORS.textMuted}
                style={styles.input}
              />

              <View style={styles.btnRow}>
                <Pressable
                  onPress={() => setCustomModalVisible(false)}
                  style={styles.cancelBtn}>
                  <Text style={styles.cancelText}>Cancel</Text>
                </Pressable>
                <Pressable onPress={handleApplyCustomDates} style={styles.applyBtn}>
                  <Text style={styles.applyText}>Apply Range</Text>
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
  filterStrip: {
    gap: SPACING.sm,
    paddingRight: SPACING.xs,
  },
  filterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 13,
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
  sectionTabsRow: {
    flexDirection: 'row',
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: RADIUS.lg,
    padding: 4,
    gap: 4,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  sectionTab: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: RADIUS.md,
    alignItems: 'center',
  },
  sectionTabActive: {
    backgroundColor: COLORS.surface,
    ...SHADOWS.card,
  },
  sectionTabText: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.textMuted,
  },
  sectionTabTextActive: {
    color: COLORS.primaryDark,
    fontWeight: '700',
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
  stateSub: {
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
  backdrop: {
    flex: 1,
    backgroundColor: COLORS.overlay,
    justifyContent: 'center',
    alignItems: 'center',
    padding: SPACING.lg,
  },
  modalCard: {
    width: '100%',
    maxWidth: 400,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.xl,
    padding: SPACING.xl,
    gap: SPACING.md,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  modalTitle: {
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
  applyBtn: {
    flex: 1,
    backgroundColor: COLORS.primary,
    borderRadius: RADIUS.md,
    paddingVertical: 12,
    alignItems: 'center',
  },
  applyText: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textOnPrimary,
  },
  pressed: {
    opacity: 0.85,
  },
  wealthBanner: {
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
  wealthBannerIcon: {
    width: 38,
    height: 38,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  wealthBannerText: {
    flex: 1,
  },
  wealthBannerTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.primaryDark,
  },
  wealthBannerSub: {
    fontSize: 11,
    color: COLORS.textMuted,
    marginTop: 1,
  },
});
