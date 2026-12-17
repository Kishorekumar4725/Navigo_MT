import React, { useMemo, useState } from 'react';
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
import { Edit3, Plus, Search, Trash2, TrendingDown, TrendingUp, X } from 'lucide-react-native';

import { COLORS, RADIUS, SHADOWS, SPACING } from '@/constants/dashboardTheme';
import {
  addInvestmentAtomic,
  deleteInvestment,
  updateInvestmentPrice,
} from '@/services/wealthService';
import { formatINR } from '@/utils/formatters';
import { INVESTMENT_TYPES } from '@/utils/wealthEngine';

export default function InvestmentsTab({ uid, accounts, investments, invSummary, hideBalance, onToast }) {
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState('All');
  const [addVisible, setAddVisible] = useState(false);
  const [priceTarget, setPriceTarget] = useState(null);
  const [priceInput, setPriceInput] = useState('');
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const [name, setName] = useState('');
  const [invType, setInvType] = useState(INVESTMENT_TYPES[0]);
  const [companyName, setCompanyName] = useState('');
  const [symbol, setSymbol] = useState('');
  const [amount, setAmount] = useState('');
  const [units, setUnits] = useState('');
  const [purchasePrice, setPurchasePrice] = useState('');
  const [purchaseDate, setPurchaseDate] = useState(new Date().toISOString().slice(0, 10));
  const [linkedAccountId, setLinkedAccountId] = useState(accounts[0]?.id || null);
  const [notes, setNotes] = useState('');

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return investments.filter((item) => {
      if (typeFilter !== 'All' && item.investmentType !== typeFilter) return false;
      if (q) {
        return (
          item.name.toLowerCase().includes(q) ||
          (item.companyName || '').toLowerCase().includes(q) ||
          (item.symbol || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [investments, searchQuery, typeFilter]);

  const resetAddForm = () => {
    setName('');
    setInvType(INVESTMENT_TYPES[0]);
    setCompanyName('');
    setSymbol('');
    setAmount('');
    setUnits('');
    setPurchasePrice('');
    setPurchaseDate(new Date().toISOString().slice(0, 10));
    setLinkedAccountId(accounts[0]?.id || null);
    setNotes('');
    setErrorMsg('');
  };

  const handleSaveInvestment = async () => {
    setErrorMsg('');
    const amt = Number(amount.replace(/[^0-9.]/g, '')) || 0;
    if (!name.trim() || amt <= 0) {
      setErrorMsg('Enter an investment name and valid amount.');
      return;
    }
    const linkedAcc = accounts.find((a) => a.id === linkedAccountId);
    setSaving(true);
    try {
      await addInvestmentAtomic(uid, {
        name,
        investmentType: invType,
        companyName,
        symbol,
        investedAmount: amt,
        units: Number(units) || 0,
        purchasePrice: Number(purchasePrice) || 0,
        purchaseDate,
        linkedAccountId: linkedAcc ? linkedAcc.id : null,
        linkedAccountName: linkedAcc?.name || '',
        notes,
      });
      setAddVisible(false);
      resetAddForm();
      onToast?.('Investment saved');
    } catch (e) {
      setErrorMsg(e?.message || 'Could not save investment.');
    } finally {
      setSaving(false);
    }
  };

  const handleUpdatePrice = async () => {
    if (!priceTarget) return;
    const p = Number(priceInput.replace(/[^0-9.]/g, ''));
    if (Number.isNaN(p) || p < 0) return;
    setSaving(true);
    try {
      await updateInvestmentPrice(uid, priceTarget.id, p);
      setPriceTarget(null);
      setPriceInput('');
      onToast?.('Market price updated (manual)');
    } catch {
      onToast?.('Could not update price');
    } finally {
      setSaving(false);
    }
  };

  const isProfit = invSummary.unrealizedPL >= 0;

  return (
    <View style={styles.container}>
      {/* Summary Header */}
      <View style={styles.summaryCard}>
        <View style={styles.summaryTop}>
          <View>
            <Text style={styles.summaryLabel}>Portfolio Current Value</Text>
            <Text style={styles.summaryHero}>
              {formatINR(invSummary.currentValue, { hidden: hideBalance })}
            </Text>
          </View>
          <Pressable
            onPress={() => {
              resetAddForm();
              setAddVisible(true);
            }}
            style={styles.addBtn}>
            <Plus size={15} color={COLORS.primaryDark} strokeWidth={2.5} />
            <Text style={styles.addBtnText}>Add</Text>
          </Pressable>
        </View>

        <View style={styles.statsRow}>
          <View style={styles.statCol}>
            <Text style={styles.statLabel}>Total Invested</Text>
            <Text style={styles.statVal}>
              {formatINR(invSummary.totalInvested, { hidden: hideBalance })}
            </Text>
          </View>
          <View style={styles.statCol}>
            <Text style={styles.statLabel}>Unrealized P&amp;L</Text>
            <View style={styles.plRow}>
              {isProfit ? (
                <TrendingUp size={13} color={COLORS.primarySoft} strokeWidth={2.4} />
              ) : (
                <TrendingDown size={13} color="#FECACA" strokeWidth={2.4} />
              )}
              <Text style={[styles.statVal, !isProfit && styles.lossLight]}>
                {formatINR(invSummary.unrealizedPL, { hidden: hideBalance, showSign: true })} (
                {invSummary.returnPct}%)
              </Text>
            </View>
          </View>
        </View>
      </View>

      {/* Allocation Bars */}
      {invSummary.allocation.length > 0 && (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Asset Allocation</Text>
          {invSummary.allocation.map((item) => (
            <View key={item.label} style={styles.allocRow}>
              <View style={styles.allocHeader}>
                <Text style={styles.allocLabel}>{item.label}</Text>
                <Text style={styles.allocVal}>
                  {formatINR(item.value, { hidden: hideBalance })} ({item.percentage}%)
                </Text>
              </View>
              <View style={styles.track}>
                <View style={[styles.fill, { width: `${Math.min(100, item.percentage)}%` }]} />
              </View>
            </View>
          ))}
        </View>
      )}

      {/* Search & Filter */}
      <View style={styles.searchWrap}>
        <Search size={15} color={COLORS.textMuted} />
        <TextInput
          value={searchQuery}
          onChangeText={setSearchQuery}
          placeholder="Search investments or symbols..."
          placeholderTextColor={COLORS.textMuted}
          style={styles.searchInput}
        />
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipsRow}>
        {['All', ...INVESTMENT_TYPES].map((t) => {
          const active = typeFilter === t;
          return (
            <Pressable
              key={t}
              onPress={() => setTypeFilter(t)}
              style={[styles.chip, active && styles.chipActive]}>
              <Text style={[styles.chipText, active && styles.chipTextActive]}>{t}</Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {/* Holdings List */}
      {filtered.length === 0 ? (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyTitle}>No investments recorded</Text>
          <Text style={styles.emptySub}>
            Tap + Add to track stocks, mutual funds, ETFs, gold, or fixed deposits.
          </Text>
        </View>
      ) : (
        filtered.map((item) => {
          const curVal =
            item.units > 0 && item.currentPrice > 0
              ? item.units * item.currentPrice
              : item.investedAmount;
          const pl = curVal - item.investedAmount;
          const pct =
            item.investedAmount > 0 ? Math.round(((pl / item.investedAmount) * 100) * 10) / 10 : 0;
          const positive = pl >= 0;

          return (
            <View key={item.id} style={styles.holdingCard}>
              <View style={styles.holdingTop}>
                <View style={styles.holdingMeta}>
                  <Text style={styles.holdingName}>
                    {item.name} {item.symbol ? `(${item.symbol})` : ''}
                  </Text>
                  <Text style={styles.holdingSub}>
                    {item.investmentType}
                    {item.companyName ? ` • ${item.companyName}` : ''}
                  </Text>
                </View>
                <View style={styles.holdingActions}>
                  <Pressable
                    onPress={() => {
                      setPriceTarget(item);
                      setPriceInput(String(item.currentPrice || item.purchasePrice || 0));
                    }}
                    style={styles.iconAction}>
                    <Edit3 size={14} color={COLORS.primaryDark} />
                  </Pressable>
                  <Pressable
                    onPress={() => deleteInvestment(uid, item.id)}
                    style={styles.iconActionDanger}>
                    <Trash2 size={14} color={COLORS.expense} />
                  </Pressable>
                </View>
              </View>

              <View style={styles.holdingGrid}>
                <View>
                  <Text style={styles.gridLabel}>Invested</Text>
                  <Text style={styles.gridVal}>
                    {formatINR(item.investedAmount, { hidden: hideBalance })}
                  </Text>
                </View>
                <View>
                  <Text style={styles.gridLabel}>Current Value</Text>
                  <Text style={styles.gridVal}>{formatINR(curVal, { hidden: hideBalance })}</Text>
                </View>
                <View>
                  <Text style={styles.gridLabel}>P&amp;L</Text>
                  <Text style={[styles.gridVal, positive ? styles.profitText : styles.lossText]}>
                    {positive ? '+' : ''}
                    {pct}%
                  </Text>
                </View>
              </View>

              <Text style={styles.priceStamp}>
                Price (manual): {formatINR(item.currentPrice)} • Units: {Number(item.units.toFixed(4))}
                {item.priceUpdatedAt
                  ? ` • Updated ${new Date(item.priceUpdatedAt).toLocaleDateString('en-IN')}`
                  : ''}
              </Text>
            </View>
          );
        })
      )}

      {/* Add Investment Modal */}
      <Modal visible={addVisible} transparent animationType="fade" onRequestClose={() => setAddVisible(false)}>
        <View style={styles.backdrop}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setAddVisible(false)} />
          <View style={styles.sheet}>
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>Add Investment</Text>
              <Pressable onPress={() => setAddVisible(false)}>
                <X size={18} color={COLORS.textSecondary} />
              </Pressable>
            </View>
            <ScrollView style={styles.scroll} contentContainerStyle={styles.formBody} keyboardShouldPersistTaps="handled">
              <TextInput value={name} onChangeText={setName} placeholder="Investment Name *" placeholderTextColor={COLORS.textMuted} style={styles.input} />
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipsRow}>
                {INVESTMENT_TYPES.map((t) => (
                  <Pressable key={t} onPress={() => setInvType(t)} style={[styles.chip, invType === t && styles.chipActive]}>
                    <Text style={[styles.chipText, invType === t && styles.chipTextActive]}>{t}</Text>
                  </Pressable>
                ))}
              </ScrollView>
              <TextInput value={companyName} onChangeText={setCompanyName} placeholder="Company / Fund Name" placeholderTextColor={COLORS.textMuted} style={styles.input} />
              <TextInput value={symbol} onChangeText={setSymbol} placeholder="Symbol / Identifier (optional)" placeholderTextColor={COLORS.textMuted} style={styles.input} />
              <TextInput value={amount} onChangeText={setAmount} placeholder="Investment Amount (₹) *" keyboardType="numeric" placeholderTextColor={COLORS.textMuted} style={styles.input} />
              <View style={styles.twoCol}>
                <TextInput value={units} onChangeText={setUnits} placeholder="Units / Qty" keyboardType="numeric" placeholderTextColor={COLORS.textMuted} style={[styles.input, styles.flex]} />
                <TextInput value={purchasePrice} onChangeText={setPurchasePrice} placeholder="Price / NAV" keyboardType="numeric" placeholderTextColor={COLORS.textMuted} style={[styles.input, styles.flex]} />
              </View>
              <TextInput value={purchaseDate} onChangeText={setPurchaseDate} placeholder="Purchase Date (YYYY-MM-DD)" placeholderTextColor={COLORS.textMuted} style={styles.input} />
              {accounts.length > 0 && (
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipsRow}>
                  <Pressable onPress={() => setLinkedAccountId(null)} style={[styles.chip, !linkedAccountId && styles.chipActive]}>
                    <Text style={[styles.chipText, !linkedAccountId && styles.chipTextActive]}>No Account</Text>
                  </Pressable>
                  {accounts.map((acc) => (
                    <Pressable key={acc.id} onPress={() => setLinkedAccountId(acc.id)} style={[styles.chip, linkedAccountId === acc.id && styles.chipActive]}>
                      <Text style={[styles.chipText, linkedAccountId === acc.id && styles.chipTextActive]}>{acc.name}</Text>
                    </Pressable>
                  ))}
                </ScrollView>
              )}
              <TextInput value={notes} onChangeText={setNotes} placeholder="Notes (optional)" placeholderTextColor={COLORS.textMuted} style={styles.input} />
              {!!errorMsg && <Text style={styles.errorText}>{errorMsg}</Text>}
              <Pressable onPress={handleSaveInvestment} disabled={saving} style={styles.primaryBtn}>
                {saving ? <ActivityIndicator color={COLORS.textOnPrimary} /> : <Text style={styles.primaryBtnText}>Save Investment</Text>}
              </Pressable>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Update Manual Price Modal */}
      <Modal visible={Boolean(priceTarget)} transparent animationType="fade" onRequestClose={() => setPriceTarget(null)}>
        <View style={styles.backdrop}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setPriceTarget(null)} />
          <View style={styles.sheet}>
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>Update Market Price (Manual)</Text>
              <Pressable onPress={() => setPriceTarget(null)}>
                <X size={18} color={COLORS.textSecondary} />
              </Pressable>
            </View>
            <Text style={styles.priceHint}>
              Enter the current market price / NAV for {priceTarget?.name}. Values are labeled as manually updated.
            </Text>
            <TextInput value={priceInput} onChangeText={setPriceInput} keyboardType="numeric" placeholder="Current Price (₹)" placeholderTextColor={COLORS.textMuted} style={styles.input} />
            <Pressable onPress={handleUpdatePrice} disabled={saving} style={styles.primaryBtn}>
              <Text style={styles.primaryBtnText}>Update Price</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: SPACING.md },
  summaryCard: {
    backgroundColor: COLORS.primaryDark,
    borderRadius: RADIUS.xl,
    padding: SPACING.lg,
    gap: SPACING.md,
    ...SHADOWS.hero,
  },
  summaryTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  summaryLabel: { fontSize: 12, color: 'rgba(255,255,255,0.8)' },
  summaryHero: { fontSize: 26, fontWeight: '800', color: COLORS.textOnPrimary },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.primaryLight,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: RADIUS.pill,
  },
  addBtnText: { fontSize: 12, fontWeight: '700', color: COLORS.primaryDark },
  statsRow: { flexDirection: 'row', gap: SPACING.md, backgroundColor: 'rgba(255,255,255,0.1)', borderRadius: RADIUS.md, padding: SPACING.md },
  statCol: { flex: 1, gap: 2 },
  statLabel: { fontSize: 11, color: 'rgba(255,255,255,0.75)' },
  statVal: { fontSize: 13, fontWeight: '700', color: COLORS.textOnPrimary },
  plRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  lossLight: { color: '#FECACA' },
  card: { backgroundColor: COLORS.surface, borderRadius: RADIUS.lg, padding: SPACING.md, borderWidth: 1, borderColor: COLORS.border, gap: SPACING.sm, ...SHADOWS.card },
  cardTitle: { fontSize: 14, fontWeight: '700', color: COLORS.textPrimary },
  allocRow: { gap: 4 },
  allocHeader: { flexDirection: 'row', justifyContent: 'space-between' },
  allocLabel: { fontSize: 12, fontWeight: '600', color: COLORS.textSecondary },
  allocVal: { fontSize: 12, fontWeight: '700', color: COLORS.primaryDark },
  track: { height: 6, borderRadius: RADIUS.pill, backgroundColor: COLORS.surfaceMuted, overflow: 'hidden' },
  fill: { height: '100%', backgroundColor: COLORS.primary, borderRadius: RADIUS.pill },
  searchWrap: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border, borderRadius: RADIUS.md, paddingHorizontal: SPACING.md, paddingVertical: 4 },
  searchInput: { flex: 1, fontSize: 13, color: COLORS.textPrimary, paddingVertical: 7 },
  chipsRow: { gap: 6, paddingVertical: 2 },
  chip: { paddingHorizontal: 11, paddingVertical: 6, borderRadius: RADIUS.pill, backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border },
  chipActive: { backgroundColor: COLORS.primaryLight, borderColor: COLORS.primary },
  chipText: { fontSize: 11, fontWeight: '600', color: COLORS.textSecondary },
  chipTextActive: { color: COLORS.primaryDark, fontWeight: '700' },
  emptyCard: { backgroundColor: COLORS.surface, borderRadius: RADIUS.lg, padding: SPACING.xl, alignItems: 'center', borderWidth: 1, borderColor: COLORS.border, gap: 4 },
  emptyTitle: { fontSize: 14, fontWeight: '700', color: COLORS.textPrimary },
  emptySub: { fontSize: 12, color: COLORS.textMuted, textAlign: 'center' },
  holdingCard: { backgroundColor: COLORS.surface, borderRadius: RADIUS.lg, padding: SPACING.md, borderWidth: 1, borderColor: COLORS.border, gap: SPACING.sm, ...SHADOWS.card },
  holdingTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 },
  holdingMeta: { flex: 1 },
  holdingName: { fontSize: 14, fontWeight: '700', color: COLORS.textPrimary },
  holdingSub: { fontSize: 11, color: COLORS.textMuted },
  holdingActions: { flexDirection: 'row', gap: 6 },
  iconAction: { width: 30, height: 30, borderRadius: RADIUS.pill, backgroundColor: COLORS.primaryLight, alignItems: 'center', justifyContent: 'center' },
  iconActionDanger: { width: 30, height: 30, borderRadius: RADIUS.pill, backgroundColor: COLORS.expenseBg, alignItems: 'center', justifyContent: 'center' },
  holdingGrid: { flexDirection: 'row', justifyContent: 'space-between', backgroundColor: COLORS.background, padding: SPACING.sm, borderRadius: RADIUS.md },
  gridLabel: { fontSize: 10, color: COLORS.textMuted },
  gridVal: { fontSize: 13, fontWeight: '700', color: COLORS.textPrimary },
  profitText: { color: COLORS.income },
  lossText: { color: COLORS.expense },
  priceStamp: { fontSize: 10, color: COLORS.textMuted },
  backdrop: { flex: 1, backgroundColor: COLORS.overlay, justifyContent: 'center', alignItems: 'center', padding: SPACING.lg },
  sheet: { width: '100%', maxWidth: 440, maxHeight: '88%', backgroundColor: COLORS.surface, borderRadius: RADIUS.xl, padding: SPACING.xl, gap: SPACING.sm },
  sheetHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 },
  sheetTitle: { fontSize: 17, fontWeight: '700', color: COLORS.textPrimary },
  scroll: { flexGrow: 0 },
  formBody: { gap: SPACING.sm },
  twoCol: { flexDirection: 'row', gap: 8 },
  flex: { flex: 1 },
  input: { backgroundColor: COLORS.background, borderWidth: 1, borderColor: COLORS.borderStrong, borderRadius: RADIUS.md, paddingHorizontal: 12, paddingVertical: 10, fontSize: 13, color: COLORS.textPrimary },
  priceHint: { fontSize: 12, color: COLORS.textSecondary, marginBottom: 4 },
  errorText: { fontSize: 12, color: COLORS.expense, fontWeight: '600' },
  primaryBtn: { backgroundColor: COLORS.primary, borderRadius: RADIUS.md, paddingVertical: 12, alignItems: 'center', marginTop: 4 },
  primaryBtnText: { fontSize: 14, fontWeight: '700', color: COLORS.textOnPrimary },
});
