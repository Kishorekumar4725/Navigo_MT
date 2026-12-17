import React, { useEffect, useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Calendar, CheckCircle2, Clock, AlertCircle, X } from 'lucide-react-native';

import { COLORS, RADIUS, SHADOWS, SPACING } from '@/constants/dashboardTheme';
import { subscribeDebtPayments } from '@/services/wealthService';
import { generateRepaymentSchedule, roundINR } from '@/utils/debtCalculator';
import { formatINR } from '@/utils/formatters';

export default function DebtDetailModal({ visible, uid, debt, hideBalance, onClose, onPressRepay }) {
  const [payments, setPayments] = useState([]);
  const [activeTab, setActiveTab] = useState('schedule'); // 'schedule' | 'history'

  useEffect(() => {
    if (!visible || !uid || !debt?.id) {
      setPayments([]);
      return undefined;
    }
    const unsub = subscribeDebtPayments(uid, debt.id, setPayments);
    return () => unsub();
  }, [visible, uid, debt?.id]);

  const schedule = useMemo(() => (debt ? generateRepaymentSchedule(debt, payments) : []), [debt, payments]);

  if (!debt) return null;

  const principal = roundINR(debt.totalAmount || 0);
  const principalRepaid = roundINR(debt.principalRepaid || 0);
  const remainingPrincipal = roundINR(Math.max(0, principal - principalRepaid));
  const interestPaid = roundINR(debt.interestPaidTotal || 0);
  const totalRepaid = roundINR(principalRepaid + interestPaid);
  const progressPct = principal > 0 ? Math.min(100, Math.round((principalRepaid / principal) * 100)) : 0;

  const nextInstalment = schedule.find((s) => s.status !== 'Paid');
  const overdueCount = schedule.filter((s) => s.status === 'Overdue').length;
  const remainingInterestEst = roundINR(
    schedule
      .filter((s) => s.status !== 'Paid')
      .reduce((sum, s) => sum + (Number(s.interestComponent) || 0), 0)
  );

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.sheet}>
          <View style={styles.header}>
            <View style={{ flex: 1 }}>
              <Text style={styles.title} numberOfLines={1}>{debt.name}</Text>
              <Text style={styles.subtitle}>
                {debt.debtType} • {debt.interestRate || 0}% p.a. ({debt.interestMethod === 'flat' ? 'Flat' : 'Reducing'})
              </Text>
            </View>
            <Pressable onPress={onClose} style={styles.closeBtn}>
              <X size={20} color={COLORS.textSecondary} />
            </Pressable>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollBody}>
            {/* Debt Dashboard Progress */}
            <View style={styles.dashCard}>
              <View style={styles.progressHeader}>
                <Text style={styles.progressLabel}>Loan Progress</Text>
                <Text style={styles.progressPct}>{progressPct}% Paid</Text>
              </View>
              <View style={styles.progressTrack}>
                <View style={[styles.progressFill, { width: `${progressPct}%` }]} />
              </View>

              <View style={styles.metricsGrid}>
                <View style={styles.metricBox}>
                  <Text style={styles.mLabel}>Original Loan</Text>
                  <Text style={styles.mVal}>{formatINR(principal, { hidden: hideBalance })}</Text>
                </View>
                <View style={styles.metricBox}>
                  <Text style={styles.mLabel}>Outstanding</Text>
                  <Text style={[styles.mVal, remainingPrincipal > 0 ? styles.lossText : styles.profitText]}>
                    {formatINR(remainingPrincipal, { hidden: hideBalance })}
                  </Text>
                </View>
                <View style={styles.metricBox}>
                  <Text style={styles.mLabel}>Monthly EMI</Text>
                  <Text style={styles.mVal}>{formatINR(debt.emiAmount || nextInstalment?.emiAmount || 0, { hidden: hideBalance })}</Text>
                </View>
                <View style={styles.metricBox}>
                  <Text style={styles.mLabel}>Total Repaid</Text>
                  <Text style={styles.mVal}>{formatINR(totalRepaid, { hidden: hideBalance })}</Text>
                </View>
                <View style={styles.metricBox}>
                  <Text style={styles.mLabel}>Interest Paid</Text>
                  <Text style={styles.mVal}>{formatINR(interestPaid, { hidden: hideBalance })}</Text>
                </View>
                <View style={styles.metricBox}>
                  <Text style={styles.mLabel}>Est. Rem. Interest</Text>
                  <Text style={styles.mVal}>{formatINR(remainingInterestEst, { hidden: hideBalance })}</Text>
                </View>
              </View>

              {nextInstalment && (
                <View style={styles.nextRow}>
                  <Calendar size={14} color={overdueCount > 0 ? COLORS.expense : COLORS.primaryDark} />
                  <Text style={[styles.nextText, overdueCount > 0 && styles.lossText]}>
                    {overdueCount > 0
                      ? `${overdueCount} overdue instalment(s) • Next: ${nextInstalment.dueDate}`
                      : `Next EMI Due: ${nextInstalment.dueDate}`}
                  </Text>
                </View>
              )}
            </View>

            {remainingPrincipal > 0 && (
              <Pressable onPress={() => onPressRepay(debt)} style={styles.repayBtn}>
                <Text style={styles.repayBtnText}>Record EMI / Principal Payment</Text>
              </Pressable>
            )}

            {/* Tab Switcher */}
            <View style={styles.tabRow}>
              <Pressable
                onPress={() => setActiveTab('schedule')}
                style={[styles.tabBtn, activeTab === 'schedule' && styles.tabActive]}>
                <Text style={[styles.tabText, activeTab === 'schedule' && styles.tabTextActive]}>
                  EMI Schedule ({schedule.length})
                </Text>
              </Pressable>
              <Pressable
                onPress={() => setActiveTab('history')}
                style={[styles.tabBtn, activeTab === 'history' && styles.tabActive]}>
                <Text style={[styles.tabText, activeTab === 'history' && styles.tabTextActive]}>
                  Payment History ({payments.length})
                </Text>
              </Pressable>
            </View>

            {activeTab === 'schedule' ? (
              schedule.length === 0 ? (
                <Text style={styles.emptyText}>Add a duration or due date to generate the EMI schedule.</Text>
              ) : (
                schedule.map((item) => {
                  const isPaid = item.status === 'Paid';
                  const isOverdue = item.status === 'Overdue';
                  return (
                    <View key={item.instalmentNumber} style={styles.schedCard}>
                      <View style={styles.schedTop}>
                        <Text style={styles.schedTitle}>
                          #{item.instalmentNumber} • {item.dueDate}
                        </Text>
                        <View
                          style={[
                            styles.statusBadge,
                            isPaid ? styles.paidBadge : isOverdue ? styles.overdueBadge : styles.upcomingBadge,
                          ]}>
                          {isPaid ? (
                            <CheckCircle2 size={11} color={COLORS.income} />
                          ) : isOverdue ? (
                            <AlertCircle size={11} color={COLORS.expense} />
                          ) : (
                            <Clock size={11} color={COLORS.primaryDark} />
                          )}
                          <Text
                            style={[
                              styles.statusText,
                              isPaid ? styles.profitText : isOverdue ? styles.lossText : styles.upcomingText,
                            ]}>
                            {item.status}
                          </Text>
                        </View>
                      </View>
                      <View style={styles.schedGrid}>
                        <Text style={styles.schedMeta}>EMI: {formatINR(item.emiAmount, { hidden: hideBalance })}</Text>
                        <Text style={styles.schedMeta}>Prin: {formatINR(item.principalComponent, { hidden: hideBalance })}</Text>
                        <Text style={styles.schedMeta}>Int: {formatINR(item.interestComponent, { hidden: hideBalance })}</Text>
                      </View>
                    </View>
                  );
                })
              )
            ) : payments.length === 0 ? (
              <Text style={styles.emptyText}>No payments recorded yet.</Text>
            ) : (
              payments.map((p) => (
                <View key={p.id} style={styles.schedCard}>
                  <View style={styles.schedTop}>
                    <Text style={styles.schedTitle}>{p.date || 'Recorded Payment'}</Text>
                    <Text style={styles.profitText}>
                      {formatINR((Number(p.principalPaid) || 0) + (Number(p.interestPaid) || 0), {
                        hidden: hideBalance,
                      })}
                    </Text>
                  </View>
                  <Text style={styles.schedMeta}>
                    Principal: {formatINR(p.principalPaid, { hidden: hideBalance })} • Interest:{' '}
                    {formatINR(p.interestPaid, { hidden: hideBalance })}
                  </Text>
                  {!!p.notes && <Text style={styles.schedMeta}>{p.notes}</Text>}
                </View>
              ))
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(6, 78, 59, 0.35)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: COLORS.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: SPACING.xl, maxHeight: '88%' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: SPACING.md },
  title: { fontSize: 18, fontWeight: '800', color: COLORS.textPrimary },
  subtitle: { fontSize: 12, color: COLORS.textMuted, marginTop: 2 },
  closeBtn: { padding: 4 },
  scrollBody: { gap: SPACING.md, paddingBottom: 24 },
  dashCard: { backgroundColor: COLORS.background, borderRadius: RADIUS.lg, padding: SPACING.md, borderWidth: 1, borderColor: COLORS.border, gap: SPACING.sm },
  progressHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  progressLabel: { fontSize: 12, fontWeight: '700', color: COLORS.textPrimary },
  progressPct: { fontSize: 12, fontWeight: '800', color: COLORS.primaryDark },
  progressTrack: { height: 8, borderRadius: 4, backgroundColor: COLORS.surfaceMuted, overflow: 'hidden' },
  progressFill: { height: '100%', backgroundColor: COLORS.primary, borderRadius: 4 },
  metricsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.sm, marginTop: 4 },
  metricBox: { width: '47%', backgroundColor: COLORS.surface, borderRadius: RADIUS.md, padding: SPACING.sm, borderWidth: 1, borderColor: COLORS.border },
  mLabel: { fontSize: 10, color: COLORS.textMuted },
  mVal: { fontSize: 13, fontWeight: '700', color: COLORS.textPrimary, marginTop: 2 },
  profitText: { color: COLORS.income, fontWeight: '700' },
  lossText: { color: COLORS.expense, fontWeight: '700' },
  nextRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 },
  nextText: { fontSize: 12, fontWeight: '600', color: COLORS.primaryDark },
  repayBtn: { backgroundColor: COLORS.primary, borderRadius: RADIUS.md, paddingVertical: 12, alignItems: 'center' },
  repayBtnText: { fontSize: 13, fontWeight: '700', color: COLORS.textOnPrimary },
  tabRow: { flexDirection: 'row', backgroundColor: COLORS.surfaceMuted, borderRadius: RADIUS.md, padding: 4, gap: 4 },
  tabBtn: { flex: 1, paddingVertical: 8, borderRadius: RADIUS.sm, alignItems: 'center' },
  tabActive: { backgroundColor: COLORS.surface, ...SHADOWS.card },
  tabText: { fontSize: 12, fontWeight: '600', color: COLORS.textMuted },
  tabTextActive: { color: COLORS.primaryDark, fontWeight: '700' },
  emptyText: { fontSize: 12, color: COLORS.textMuted, textAlign: 'center', paddingVertical: SPACING.lg },
  schedCard: { backgroundColor: COLORS.surface, borderRadius: RADIUS.md, padding: SPACING.sm, borderWidth: 1, borderColor: COLORS.border, gap: 4 },
  schedTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  schedTitle: { fontSize: 12, fontWeight: '700', color: COLORS.textPrimary },
  schedGrid: { flexDirection: 'row', justifyContent: 'space-between' },
  schedMeta: { fontSize: 11, color: COLORS.textSecondary },
  statusBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 3, borderRadius: RADIUS.pill },
  paidBadge: { backgroundColor: COLORS.incomeBg },
  overdueBadge: { backgroundColor: COLORS.expenseBg },
  upcomingBadge: { backgroundColor: COLORS.primaryLight },
  statusText: { fontSize: 10, fontWeight: '700' },
  upcomingText: { color: COLORS.primaryDark },
});
