import React, { useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Pause, Play, Plus, StopCircle, X } from 'lucide-react-native';

import { COLORS, RADIUS, SHADOWS, SPACING } from '@/constants/dashboardTheme';
import {
  addSipPlan,
  recordSipInstalmentAtomic,
  updateSipStatus,
} from '@/services/wealthService';
import { formatINR } from '@/utils/formatters';
import { isDateOverdue } from '@/utils/wealthEngine';

export default function SipTab({ uid, accounts, sipPlans, investmentTxs, hideBalance, onToast }) {
  const [addVisible, setAddVisible] = useState(false);
  const [instTarget, setInstTarget] = useState(null);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const [fundName, setFundName] = useState('');
  const [fundCategory, setFundCategory] = useState('Equity');
  const [monthlyAmount, setMonthlyAmount] = useState('');
  const [frequency, setFrequency] = useState('Monthly');
  const [currentNav, setCurrentNav] = useState('');
  const [linkedAccountId, setLinkedAccountId] = useState(accounts[0]?.id || null);

  const [instNav, setInstNav] = useState('');
  const [instAccountId, setInstAccountId] = useState(accounts[0]?.id || null);

  const handleCreateSip = async () => {
    setErrorMsg('');
    const amt = Number(monthlyAmount.replace(/[^0-9.]/g, '')) || 0;
    if (!fundName.trim() || amt <= 0) {
      setErrorMsg('Enter fund name and valid SIP amount.');
      return;
    }
    setSaving(true);
    try {
      await addSipPlan(uid, {
        fundName,
        fundCategory,
        monthlyAmount: amt,
        frequency,
        currentNav: Number(currentNav) || 0,
        linkedAccountId,
      });
      setAddVisible(false);
      setFundName('');
      setMonthlyAmount('');
      setCurrentNav('');
      onToast?.('SIP plan created');
    } catch (e) {
      setErrorMsg(e?.message || 'Could not create SIP plan.');
    } finally {
      setSaving(false);
    }
  };

  const handleRecordInstalment = async () => {
    if (!instTarget) return;
    setErrorMsg('');
    setSaving(true);
    try {
      await recordSipInstalmentAtomic(uid, {
        sip: instTarget,
        amount: instTarget.monthlyAmount,
        nav: Number(instNav) || instTarget.currentNav,
        linkedAccountId: instAccountId,
      });
      setInstTarget(null);
      setInstNav('');
      onToast?.('SIP instalment recorded');
    } catch (e) {
      setErrorMsg(e?.message || 'Could not record instalment.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.headerRow}>
        <Text style={styles.sectionTitle}>SIP &amp; Mutual Funds</Text>
        <Pressable
          onPress={() => {
            setErrorMsg('');
            setAddVisible(true);
          }}
          style={styles.addBtn}>
          <Plus size={14} color={COLORS.textOnPrimary} strokeWidth={2.5} />
          <Text style={styles.addBtnText}>New SIP</Text>
        </Pressable>
      </View>

      {sipPlans.length === 0 ? (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyTitle}>No SIP plans yet</Text>
          <Text style={styles.emptySub}>
            Track monthly SIP instalments, NAV, returns, and upcoming dates without auto-debits.
          </Text>
        </View>
      ) : (
        sipPlans.map((sip) => {
          const curVal =
            sip.totalUnits > 0 && sip.currentNav > 0
              ? sip.totalUnits * sip.currentNav
              : sip.totalInvested;
          const overdue = sip.status === 'active' && isDateOverdue(sip.nextSipDate);

          return (
            <View key={sip.id} style={styles.card}>
              <View style={styles.topRow}>
                <View style={styles.meta}>
                  <Text style={styles.fundName}>{sip.fundName}</Text>
                  <Text style={styles.fundSub}>
                    {sip.fundCategory} • {sip.frequency} • {formatINR(sip.monthlyAmount)}
                  </Text>
                </View>
                <View
                  style={[
                    styles.statusPill,
                    sip.status === 'active'
                      ? styles.activeBg
                      : sip.status === 'paused'
                        ? styles.pausedBg
                        : styles.stoppedBg,
                  ]}>
                  <Text style={styles.statusText}>{sip.status}</Text>
                </View>
              </View>

              <View style={styles.grid}>
                <View>
                  <Text style={styles.gLabel}>Invested</Text>
                  <Text style={styles.gVal}>{formatINR(sip.totalInvested, { hidden: hideBalance })}</Text>
                </View>
                <View>
                  <Text style={styles.gLabel}>Value</Text>
                  <Text style={styles.gVal}>{formatINR(curVal, { hidden: hideBalance })}</Text>
                </View>
                <View>
                  <Text style={styles.gLabel}>Instalments</Text>
                  <Text style={styles.gVal}>{sip.instalmentsPaid}</Text>
                </View>
              </View>

              <Text style={[styles.nextDate, overdue && styles.overdueText]}>
                Next SIP: {sip.nextSipDate || 'Not set'} {overdue ? '(Overdue)' : ''}
              </Text>

              <View style={styles.actionsRow}>
                {sip.status === 'active' && (
                  <Pressable
                    onPress={() => {
                      setInstTarget(sip);
                      setInstNav(String(sip.currentNav || ''));
                      setInstAccountId(sip.linkedAccountId || accounts[0]?.id || null);
                      setErrorMsg('');
                    }}
                    style={styles.payBtn}>
                    <Text style={styles.payBtnText}>Record Instalment</Text>
                  </Pressable>
                )}
                {sip.status === 'active' && (
                  <Pressable onPress={() => updateSipStatus(uid, sip.id, 'paused')} style={styles.iconBtn}>
                    <Pause size={14} color={COLORS.warning} />
                  </Pressable>
                )}
                {sip.status === 'paused' && (
                  <Pressable onPress={() => updateSipStatus(uid, sip.id, 'active')} style={styles.iconBtn}>
                    <Play size={14} color={COLORS.income} />
                  </Pressable>
                )}
                {sip.status !== 'stopped' && (
                  <Pressable onPress={() => updateSipStatus(uid, sip.id, 'stopped')} style={styles.iconBtn}>
                    <StopCircle size={14} color={COLORS.expense} />
                  </Pressable>
                )}
              </View>
            </View>
          );
        })
      )}

      {/* SIP Payment History */}
      {investmentTxs.length > 0 && (
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Investment &amp; SIP History</Text>
          {investmentTxs.slice(0, 6).map((tx) => (
            <View key={tx.id} style={styles.histRow}>
              <View>
                <Text style={styles.histTitle}>{tx.investmentName}</Text>
                <Text style={styles.histSub}>
                  {tx.kind === 'sip_instalment' ? 'SIP Instalment' : 'Purchase'} • {tx.date}
                </Text>
              </View>
              <Text style={styles.histAmt}>{formatINR(tx.amount, { hidden: hideBalance })}</Text>
            </View>
          ))}
        </View>
      )}

      {/* Create SIP Modal */}
      <Modal visible={addVisible} transparent animationType="fade" onRequestClose={() => setAddVisible(false)}>
        <View style={styles.backdrop}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setAddVisible(false)} />
          <View style={styles.sheet}>
            <View style={styles.topRow}>
              <Text style={styles.sheetTitle}>New SIP Plan</Text>
              <Pressable onPress={() => setAddVisible(false)}><X size={18} color={COLORS.textSecondary} /></Pressable>
            </View>
            <TextInput value={fundName} onChangeText={setFundName} placeholder="Mutual Fund Name *" placeholderTextColor={COLORS.textMuted} style={styles.input} />
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipsRow}>
              {['Equity', 'Debt', 'Hybrid', 'Index', 'ELSS'].map((c) => (
                <Pressable key={c} onPress={() => setFundCategory(c)} style={[styles.chip, fundCategory === c && styles.chipActive]}>
                  <Text style={[styles.chipText, fundCategory === c && styles.chipTextActive]}>{c}</Text>
                </Pressable>
              ))}
            </ScrollView>
            <TextInput value={monthlyAmount} onChangeText={setMonthlyAmount} placeholder="SIP Amount (₹) *" keyboardType="numeric" placeholderTextColor={COLORS.textMuted} style={styles.input} />
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipsRow}>
              {['Weekly', 'Monthly', 'Quarterly'].map((f) => (
                <Pressable key={f} onPress={() => setFrequency(f)} style={[styles.chip, frequency === f && styles.chipActive]}>
                  <Text style={[styles.chipText, frequency === f && styles.chipTextActive]}>{f}</Text>
                </Pressable>
              ))}
            </ScrollView>
            <TextInput value={currentNav} onChangeText={setCurrentNav} placeholder="Current NAV (optional)" keyboardType="numeric" placeholderTextColor={COLORS.textMuted} style={styles.input} />
            {!!errorMsg && <Text style={styles.errorText}>{errorMsg}</Text>}
            <Pressable onPress={handleCreateSip} disabled={saving} style={styles.primaryBtn}>
              {saving ? <ActivityIndicator color={COLORS.textOnPrimary} /> : <Text style={styles.primaryBtnText}>Create SIP</Text>}
            </Pressable>
          </View>
        </View>
      </Modal>

      {/* Record Instalment Modal */}
      <Modal visible={Boolean(instTarget)} transparent animationType="fade" onRequestClose={() => setInstTarget(null)}>
        <View style={styles.backdrop}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setInstTarget(null)} />
          <View style={styles.sheet}>
            <View style={styles.topRow}>
              <Text style={styles.sheetTitle}>Record SIP Instalment</Text>
              <Pressable onPress={() => setInstTarget(null)}><X size={18} color={COLORS.textSecondary} /></Pressable>
            </View>
            <Text style={styles.fundSub}>
              {instTarget?.fundName} • {formatINR(instTarget?.monthlyAmount)}
            </Text>
            <TextInput value={instNav} onChangeText={setInstNav} placeholder="NAV at purchase (manual)" keyboardType="numeric" placeholderTextColor={COLORS.textMuted} style={styles.input} />
            {accounts.length > 0 && (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipsRow}>
                {accounts.map((acc) => (
                  <Pressable key={acc.id} onPress={() => setInstAccountId(acc.id)} style={[styles.chip, instAccountId === acc.id && styles.chipActive]}>
                    <Text style={[styles.chipText, instAccountId === acc.id && styles.chipTextActive]}>{acc.name}</Text>
                  </Pressable>
                ))}
              </ScrollView>
            )}
            {!!errorMsg && <Text style={styles.errorText}>{errorMsg}</Text>}
            <Pressable onPress={handleRecordInstalment} disabled={saving} style={styles.primaryBtn}>
              {saving ? <ActivityIndicator color={COLORS.textOnPrimary} /> : <Text style={styles.primaryBtnText}>Confirm Instalment</Text>}
            </Pressable>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: SPACING.md },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: COLORS.textPrimary },
  addBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: COLORS.primary, paddingHorizontal: 12, paddingVertical: 8, borderRadius: RADIUS.pill },
  addBtnText: { fontSize: 12, fontWeight: '700', color: COLORS.textOnPrimary },
  emptyCard: { backgroundColor: COLORS.surface, borderRadius: RADIUS.lg, padding: SPACING.xl, alignItems: 'center', borderWidth: 1, borderColor: COLORS.border, gap: 4 },
  emptyTitle: { fontSize: 14, fontWeight: '700', color: COLORS.textPrimary },
  emptySub: { fontSize: 12, color: COLORS.textMuted, textAlign: 'center' },
  card: { backgroundColor: COLORS.surface, borderRadius: RADIUS.lg, padding: SPACING.md, borderWidth: 1, borderColor: COLORS.border, gap: SPACING.sm, ...SHADOWS.card },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 },
  meta: { flex: 1 },
  fundName: { fontSize: 14, fontWeight: '700', color: COLORS.textPrimary },
  fundSub: { fontSize: 12, color: COLORS.textMuted },
  statusPill: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: RADIUS.pill },
  activeBg: { backgroundColor: COLORS.incomeBg },
  pausedBg: { backgroundColor: COLORS.warningBg },
  stoppedBg: { backgroundColor: COLORS.expenseBg },
  statusText: { fontSize: 10, fontWeight: '700', color: COLORS.textPrimary, textTransform: 'capitalize' },
  grid: { flexDirection: 'row', justifyContent: 'space-between', backgroundColor: COLORS.background, padding: SPACING.sm, borderRadius: RADIUS.md },
  gLabel: { fontSize: 10, color: COLORS.textMuted },
  gVal: { fontSize: 13, fontWeight: '700', color: COLORS.textPrimary },
  nextDate: { fontSize: 12, fontWeight: '600', color: COLORS.primaryDark },
  overdueText: { color: COLORS.expense },
  actionsRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  payBtn: { flex: 1, backgroundColor: COLORS.primaryLight, paddingVertical: 8, borderRadius: RADIUS.md, alignItems: 'center' },
  payBtnText: { fontSize: 12, fontWeight: '700', color: COLORS.primaryDark },
  iconBtn: { width: 34, height: 34, borderRadius: RADIUS.pill, backgroundColor: COLORS.surfaceMuted, alignItems: 'center', justifyContent: 'center' },
  histRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 6, borderTopWidth: 1, borderTopColor: COLORS.border },
  histTitle: { fontSize: 13, fontWeight: '600', color: COLORS.textPrimary },
  histSub: { fontSize: 11, color: COLORS.textMuted },
  histAmt: { fontSize: 13, fontWeight: '700', color: COLORS.primaryDark },
  backdrop: { flex: 1, backgroundColor: COLORS.overlay, justifyContent: 'center', alignItems: 'center', padding: SPACING.lg },
  sheet: { width: '100%', maxWidth: 420, backgroundColor: COLORS.surface, borderRadius: RADIUS.xl, padding: SPACING.xl, gap: SPACING.sm },
  sheetTitle: { fontSize: 17, fontWeight: '700', color: COLORS.textPrimary },
  input: { backgroundColor: COLORS.background, borderWidth: 1, borderColor: COLORS.borderStrong, borderRadius: RADIUS.md, paddingHorizontal: 12, paddingVertical: 10, fontSize: 13, color: COLORS.textPrimary },
  chipsRow: { gap: 6, paddingVertical: 2 },
  chip: { paddingHorizontal: 11, paddingVertical: 6, borderRadius: RADIUS.pill, backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border },
  chipActive: { backgroundColor: COLORS.primaryLight, borderColor: COLORS.primary },
  chipText: { fontSize: 11, fontWeight: '600', color: COLORS.textSecondary },
  chipTextActive: { color: COLORS.primaryDark, fontWeight: '700' },
  errorText: { fontSize: 12, color: COLORS.expense, fontWeight: '600' },
  primaryBtn: { backgroundColor: COLORS.primary, borderRadius: RADIUS.md, paddingVertical: 12, alignItems: 'center', marginTop: 4 },
  primaryBtnText: { fontSize: 14, fontWeight: '700', color: COLORS.textOnPrimary },
});
