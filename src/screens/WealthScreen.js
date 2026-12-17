import React, { useEffect, useMemo, useState } from 'react';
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
import { ArrowLeft, Eye, EyeOff } from 'lucide-react-native';

import BottomNavBar from '@/components/dashboard/BottomNavBar';
import DebtLendingTab from '@/components/wealth/DebtLendingTab';
import InvestmentsTab from '@/components/wealth/InvestmentsTab';
import NetWorthTab from '@/components/wealth/NetWorthTab';
import SipTab from '@/components/wealth/SipTab';
import { COLORS, RADIUS, SHADOWS, SPACING } from '@/constants/dashboardTheme';
import { useAuth } from '@/context/AuthContext';
import { subscribeToUserDashboardData } from '@/services/firestoreService';
import { subscribeToWealthData } from '@/services/wealthService';
import { computeNetWorth } from '@/utils/wealthEngine';

const TABS = [
  { id: 'investments', label: 'Investments' },
  { id: 'sips', label: 'SIPs' },
  { id: 'debt', label: 'Debt & Lend' },
  { id: 'networth', label: 'Net Worth' },
];

/**
 * Navigo_MT Investment, SIP, Debt, Lending & Net Worth Management Screen.
 */
export default function WealthScreen() {
  const { width } = useWindowDimensions();
  const isWide = width >= 768;
  const { user: authUser } = useAuth();

  const [activeTab, setActiveTab] = useState('investments');
  const [hideBalance, setHideBalance] = useState(false);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  const [accounts, setAccounts] = useState([]);
  const [investments, setInvestments] = useState([]);
  const [sipPlans, setSipPlans] = useState([]);
  const [investmentTxs, setInvestmentTxs] = useState([]);
  const [debts, setDebts] = useState([]);
  const [lending, setLending] = useState([]);

  useEffect(() => {
    if (!authUser?.uid) return undefined;
    setLoading(true);
    setErrorMsg('');

    const unsubAcc = subscribeToUserDashboardData(authUser.uid, {
      onAccounts: (liveAcc) => {
        setAccounts(liveAcc);
        setLoading(false);
      },
      onError: (err) => {
        setErrorMsg(err?.message || 'Unable to load wealth data.');
        setLoading(false);
      },
    });

    const unsubWealth = subscribeToWealthData(authUser.uid, {
      onInvestments: setInvestments,
      onSipPlans: setSipPlans,
      onInvestmentTxs: setInvestmentTxs,
      onDebts: setDebts,
      onLending: setLending,
      onError: () => {},
    });

    return () => {
      unsubAcc();
      unsubWealth();
    };
  }, [authUser?.uid]);

  const netWorthData = useMemo(
    () => computeNetWorth({ accounts, investments, sipPlans, debts, lending }),
    [accounts, investments, sipPlans, debts, lending]
  );

  const handleBottomTab = (tabId) => {
    if (tabId === 'Home') router.replace('/');
    else if (tabId === 'Accounts') router.replace('/accounts');
    else if (tabId === 'Transactions') router.replace('/transactions');
    else if (tabId === 'To-Do') router.replace('/todo');
    else if (tabId === 'Analytics') router.replace('/analytics');
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <View style={styles.root}>
        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={[styles.scrollContent, isWide && styles.wide]}
          showsVerticalScrollIndicator={false}>
          <View style={styles.headerRow}>
            <Pressable onPress={() => router.replace('/analytics')} style={styles.iconBtn}>
              <ArrowLeft size={18} color={COLORS.textPrimary} strokeWidth={2.2} />
            </Pressable>
            <View style={styles.headerText}>
              <Text style={styles.title}>Wealth &amp; Debt</Text>
              <Text style={styles.subtitle}>Investments, SIPs, Loans &amp; Net Worth</Text>
            </View>
            <Pressable onPress={() => setHideBalance((p) => !p)} style={styles.iconBtn}>
              {hideBalance ? (
                <EyeOff size={18} color={COLORS.textPrimary} />
              ) : (
                <Eye size={18} color={COLORS.textPrimary} />
              )}
            </Pressable>
          </View>

          <View style={styles.tabBar}>
            {TABS.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <Pressable
                  key={tab.id}
                  onPress={() => setActiveTab(tab.id)}
                  style={[styles.tabBtn, active && styles.tabBtnActive]}>
                  <Text
                    style={[styles.tabText, active && styles.tabTextActive]}
                    numberOfLines={1}>
                    {tab.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {loading ? (
            <View style={styles.stateCard}>
              <ActivityIndicator size="small" color={COLORS.primary} />
              <Text style={styles.stateSub}>Loading portfolio &amp; debt records...</Text>
            </View>
          ) : errorMsg ? (
            <View style={styles.stateCard}>
              <Text style={styles.errorText}>{errorMsg}</Text>
            </View>
          ) : activeTab === 'investments' ? (
            <InvestmentsTab
              uid={authUser?.uid}
              accounts={accounts}
              investments={investments}
              invSummary={netWorthData.invSummary}
              hideBalance={hideBalance}
            />
          ) : activeTab === 'sips' ? (
            <SipTab
              uid={authUser?.uid}
              accounts={accounts}
              sipPlans={sipPlans}
              investmentTxs={investmentTxs}
              hideBalance={hideBalance}
            />
          ) : activeTab === 'debt' ? (
            <DebtLendingTab
              uid={authUser?.uid}
              accounts={accounts}
              debts={debts}
              lending={lending}
              debtSummary={netWorthData.debtSummary}
              hideBalance={hideBalance}
            />
          ) : (
            <NetWorthTab netWorthData={netWorthData} hideBalance={hideBalance} />
          )}
        </ScrollView>

        <BottomNavBar activeTab="Analytics" onSelectTab={handleBottomTab} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: COLORS.background },
  root: { flex: 1, backgroundColor: COLORS.background },
  scrollView: { flex: 1 },
  scrollContent: {
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.sm,
    paddingBottom: SPACING.xxl,
    gap: SPACING.md,
  },
  wide: { maxWidth: 680, width: '100%', alignSelf: 'center' },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm },
  headerText: { flex: 1 },
  title: { fontSize: 21, fontWeight: '800', color: COLORS.textPrimary },
  subtitle: { fontSize: 12, color: COLORS.textMuted },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
    ...SHADOWS.card,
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
  tabBtn: { flex: 1, paddingVertical: 8, borderRadius: RADIUS.md, alignItems: 'center' },
  tabBtnActive: { backgroundColor: COLORS.surface, ...SHADOWS.card },
  tabText: { fontSize: 11, fontWeight: '600', color: COLORS.textMuted },
  tabTextActive: { color: COLORS.primaryDark, fontWeight: '700' },
  stateCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    padding: SPACING.xl,
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  stateSub: { fontSize: 12, color: COLORS.textMuted },
  errorText: { fontSize: 12, color: COLORS.expense, fontWeight: '600' },
});
