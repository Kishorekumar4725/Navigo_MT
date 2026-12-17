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
import { Calendar, Plus, Trash2, X } from 'lucide-react-native';

import CalendarDatePickerModal from '@/components/common/CalendarDatePickerModal';
import DebtDetailModal from './DebtDetailModal';
import {
  addMonthsISO,
  calculateLoanSummary,
  diffMonthsBetween,
  formatISODate,
} from '@/utils/debtCalculator';
import { COLORS, RADIUS, SHADOWS, SPACING } from '@/constants/dashboardTheme';
import {
  addDebtAtomic,
  addLendingAtomic,
  deleteDebt,
  deleteLending,
  recordDebtPaymentAtomic,
  recordLendingRepaymentAtomic,
} from '@/services/wealthService';
import { formatINR } from '@/utils/formatters';
import {
  DEBT_TYPES,
  getDebtRemaining,
  getLendingRemaining,
  isDateOverdue,
} from '@/utils/wealthEngine';

function getDebtMonthlyMetrics(debt, outstandingPrincipal) {
  const rate = Number(debt.interestRate) || 0;
  const r = rate / 12 / 100;
  const isFlat = debt.interestMethod === 'flat';
  const interestBase = isFlat ? Number(debt.totalAmount) || outstandingPrincipal : outstandingPrincipal;
  const monthlyInterest =
    outstandingPrincipal > 0 && r > 0 ? Math.round(interestBase * r * 100) / 100 : 0;

  let monthlyPayment = Number(debt.emiAmount) > 0 ? Number(debt.emiAmount) : null;
  if (monthlyPayment === null && outstandingPrincipal > 0 && (debt.durationMonths || debt.dueDate)) {
    const start = debt.startDate || debt.borrowingDate || formatISODate(new Date());
    const n =
      Number(debt.durationMonths) > 0
        ? Math.round(Number(debt.durationMonths))
        : Math.max(1, diffMonthsBetween(start, debt.dueDate));
    if (n > 0) {
      const summary = calculateLoanSummary({
        principal: outstandingPrincipal,
        annualRate: rate,
        durationMonths: n,
        interestMethod: debt.interestMethod === 'flat' ? 'flat' : 'reducing',
        startDate: start,
      });
      monthlyPayment = summary.emi;
    }
  }

  return { monthlyInterest, monthlyPayment };
}

export default function DebtLendingTab({
  uid,
  accounts,
  debts,
  lending,
  debtSummary,
  hideBalance,
  onToast,
}) {
  const [subTab, setSubTab] = useState('borrowed'); // 'borrowed' | 'lent'
  const [addVisible, setAddVisible] = useState(false);
  const [repayDebtTarget, setRepayDebtTarget] = useState(null);
  const [detailDebt, setDetailDebt] = useState(null);
  const [repayLendTarget, setRepayLendTarget] = useState(null);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Add Debt / Lend state
  const [name, setName] = useState('');
  const [debtType, setDebtType] = useState(DEBT_TYPES[0]);
  const [amount, setAmount] = useState('');
  const [interestRate, setInterestRate] = useState('');
  const [interestMethod, setInterestMethod] = useState('reducing');
  const [startDate, setStartDate] = useState(formatISODate(new Date()));
  const [durationMonths, setDurationMonths] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [calendarVisible, setCalendarVisible] = useState(false);
  const [linkedAccountId, setLinkedAccountId] = useState(null);
  const [notes, setNotes] = useState('');

  // Repayment state
  const [principalInput, setPrincipalInput] = useState('');
  const [interestInput, setInterestInput] = useState('');
  const [payAccountId, setPayAccountId] = useState(accounts[0]?.id || null);

  const resetAdd = () => {
    setName('');
    setDebtType(DEBT_TYPES[0]);
    setAmount('');
    setInterestRate('');
    setInterestMethod('reducing');
    setStartDate(formatISODate(new Date()));
    setDurationMonths('');
    setDueDate('');
    setLinkedAccountId(null);
    setNotes('');
    setErrorMsg('');
  };

  const parsedAmount = Number(amount.replace(/[^0-9.]/g, '')) || 0;
  const parsedRate = Number(interestRate) || 0;
  const parsedDuration = Number(durationMonths) || 0;
  const emiPreview =
    subTab === 'borrowed' && parsedAmount > 0 && parsedDuration > 0
      ? calculateLoanSummary({
          principal: parsedAmount,
          annualRate: parsedRate,
          durationMonths: parsedDuration,
          interestMethod,
          startDate,
        })
      : null;

  const handleSaveEntry = async () => {
    setErrorMsg('');
    const amt = parsedAmount;
    if (!name.trim() || amt <= 0) {
      setErrorMsg('Enter a name and valid amount.');
      return;
    }
    setSaving(true);
    try {
      if (subTab === 'borrowed') {
        await addDebtAtomic(uid, {
          name,
          debtType,
          totalAmount: amt,
          interestRate: parsedRate,
          interestMethod,
          startDate,
          durationMonths: parsedDuration,
          emiAmount: emiPreview?.emi || 0,
          totalInterestPayable: emiPreview?.totalInterest || 0,
          totalRepaymentAmount: emiPreview?.totalRepayment || amt,
          dueDate,
          linkedAccountId,
          creditAccount: Boolean(linkedAccountId),
          notes,
        });
        onToast?.('Debt recorded (excluded from income)');
      } else {
        await addLendingAtomic(uid, {
          personName: name,
          amountLent: amt,
          expectedReturnDate: dueDate,
          linkedAccountId,
          notes,
        });
        onToast?.('Lending recorded as receivable');
      }
      setAddVisible(false);
      resetAdd();
    } catch (e) {
      setErrorMsg(e?.message || 'Could not save record.');
    } finally {
      setSaving(false);
    }
  };

  const handleDebtRepayment = async () => {
    if (!repayDebtTarget) return;
    setErrorMsg('');
    setSaving(true);
    try {
      await recordDebtPaymentAtomic(uid, {
        debt: repayDebtTarget,
        principalPaid: Number(principalInput) || 0,
        interestPaid: Number(interestInput) || 0,
        linkedAccountId: payAccountId,
      });
      setRepayDebtTarget(null);
      setPrincipalInput('');
      setInterestInput('');
      onToast?.('Debt repayment recorded');
    } catch (e) {
      setErrorMsg(e?.message || 'Could not record repayment.');
    } finally {
      setSaving(false);
    }
  };

  const handleLendingRepayment = async () => {
    if (!repayLendTarget) return;
    setErrorMsg('');
    setSaving(true);
    try {
      await recordLendingRepaymentAtomic(uid, {
        lending: repayLendTarget,
        amountReceived: Number(principalInput) || 0,
        linkedAccountId: payAccountId,
      });
      setRepayLendTarget(null);
      setPrincipalInput('');
      onToast?.('Lending repayment recorded');
    } catch (e) {
      setErrorMsg(e?.message || 'Could not record repayment.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={styles.container}>
      {/* Summary Strip */}
      <View style={styles.summaryRow}>
        <View style={styles.summaryBox}>
          <Text style={styles.sumLabel}>Total Liabilities</Text>
          <Text style={[styles.sumVal, styles.lossText]}>
            {formatINR(debtSummary.totalLiabilities, { hidden: hideBalance })}
          </Text>
        </View>
        <View style={styles.summaryBox}>
          <Text style={styles.sumLabel}>Total Receivables</Text>
          <Text style={[styles.sumVal, styles.profitText]}>
            {formatINR(debtSummary.totalReceivables, { hidden: hideBalance })}
          </Text>
        </View>
      </View>

      {/* Switcher */}
      <View style={styles.switchRow}>
        <Pressable
          onPress={() => setSubTab('borrowed')}
          style={[styles.switchBtn, subTab === 'borrowed' && styles.switchActive]}>
          <Text style={[styles.switchText, subTab === 'borrowed' && styles.switchTextActive]}>
            Money Borrowed ({debts.length})
          </Text>
        </Pressable>
        <Pressable
          onPress={() => setSubTab('lent')}
          style={[styles.switchBtn, subTab === 'lent' && styles.switchActive]}>
          <Text style={[styles.switchText, subTab === 'lent' && styles.switchTextActive]}>
            Money Lent ({lending.length})
          </Text>
        </Pressable>
      </View>

      <View style={styles.actionHeader}>
        <Text style={styles.sectionTitle}>
          {subTab === 'borrowed' ? 'Debts & Loans' : 'Receivables'}
        </Text>
        <Pressable
          onPress={() => {
            resetAdd();
            setAddVisible(true);
          }}
          style={styles.addBtn}>
          <Plus size={14} color={COLORS.textOnPrimary} strokeWidth={2.5} />
          <Text style={styles.addBtnText}>{subTab === 'borrowed' ? 'Add Debt' : 'Add Lending'}</Text>
        </Pressable>
      </View>

      {subTab === 'borrowed' ? (
        debts.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>No borrowed debts recorded</Text>
            <Text style={styles.emptySub}>Track loans, credit cards, and personal borrowings.</Text>
          </View>
        ) : (
          debts.map((debt) => {
            const remaining = getDebtRemaining(debt);
            const overdue = remaining > 0 && isDateOverdue(debt.dueDate);
            const { monthlyInterest, monthlyPayment } = getDebtMonthlyMetrics(debt, remaining);
            return (
              <View key={debt.id} style={styles.card}>
                <View style={styles.topRow}>
                  <View style={styles.meta}>
                    <Text style={styles.name}>{debt.name}</Text>
                    <Text style={styles.sub}>
                      {debt.debtType}
                      {debt.interestRate
                        ? ` • ${debt.interestRate}% p.a. (${debt.interestMethod === 'flat' ? 'Flat' : 'Reducing'})`
                        : ''}
                    </Text>
                  </View>
                  <Pressable onPress={() => deleteDebt(uid, debt.id)}>
                    <Trash2 size={15} color={COLORS.textMuted} />
                  </Pressable>
                </View>

                <View style={styles.grid}>
                  <View>
                    <Text style={styles.gLabel}>Principal</Text>
                    <Text style={styles.gVal}>{formatINR(debt.totalAmount, { hidden: hideBalance })}</Text>
                  </View>
                  <View>
                    <Text style={styles.gLabel}>Remaining</Text>
                    <Text style={[styles.gVal, remaining > 0 ? styles.lossText : styles.profitText]}>
                      {formatINR(remaining, { hidden: hideBalance })}
                    </Text>
                  </View>
                  <View>
                    <Text style={styles.gLabel}>Interest Paid</Text>
                    <Text style={styles.gVal}>
                      {formatINR(debt.interestPaidTotal, { hidden: hideBalance })}
                    </Text>
                  </View>
                </View>

                {(monthlyInterest > 0 || monthlyPayment !== null) && (
                  <View style={styles.monthlyRow}>
                    {monthlyInterest > 0 && (
                      <View style={styles.monthlyChip}>
                        <Text style={styles.gLabel}>Monthly Interest</Text>
                        <Text style={styles.monthlyVal}>
                          {formatINR(monthlyInterest, { hidden: hideBalance })}
                        </Text>
                      </View>
                    )}
                    {monthlyPayment !== null && (
                      <View style={styles.monthlyChip}>
                        <Text style={styles.gLabel}>Pay / Month</Text>
                        <Text style={styles.monthlyPayVal}>
                          {formatINR(monthlyPayment, { hidden: hideBalance })}
                        </Text>
                      </View>
                    )}
                  </View>
                )}

                {!!debt.dueDate && (
                  <View style={styles.dueRow}>
                    <Calendar
                      size={13}
                      color={overdue ? COLORS.expense : COLORS.textSecondary}
                      strokeWidth={2}
                    />
                    <Text style={[styles.dueText, overdue && styles.lossText]}>
                      Due: {debt.dueDate} {overdue ? '(Overdue)' : ''}
                    </Text>
                  </View>
                )}

                <View style={styles.cardActions}>
                  <Pressable onPress={() => setDetailDebt(debt)} style={styles.detailBtn}>
                    <Text style={styles.detailBtnText}>Schedule &amp; Details</Text>
                  </Pressable>
                  {remaining > 0 && (
                    <Pressable
                      onPress={() => {
                        setRepayDebtTarget(debt);
                        setPrincipalInput('');
                        setInterestInput('');
                        setPayAccountId(accounts[0]?.id || null);
                        setErrorMsg('');
                      }}
                      style={[styles.payBtn, { flex: 1 }]}>
                      <Text style={styles.payBtnText}>Record Repayment</Text>
                    </Pressable>
                  )}
                </View>
              </View>
            );
          })
        )
      ) : lending.length === 0 ? (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyTitle}>No money lent recorded</Text>
          <Text style={styles.emptySub}>Track money lent to friends or family as receivables.</Text>
        </View>
      ) : (
        lending.map((item) => {
          const remaining = getLendingRemaining(item);
          const overdue = remaining > 0 && isDateOverdue(item.expectedReturnDate);
          const displayStatus = overdue && remaining > 0 ? 'Overdue' : item.status;

          return (
            <View key={item.id} style={styles.card}>
              <View style={styles.topRow}>
                <View style={styles.meta}>
                  <Text style={styles.name}>{item.personName}</Text>
                  <Text style={styles.sub}>Status: {displayStatus}</Text>
                </View>
                <Pressable onPress={() => deleteLending(uid, item.id)}>
                  <Trash2 size={15} color={COLORS.textMuted} />
                </Pressable>
              </View>

              <View style={styles.grid}>
                <View>
                  <Text style={styles.gLabel}>Lent</Text>
                  <Text style={styles.gVal}>{formatINR(item.amountLent, { hidden: hideBalance })}</Text>
                </View>
                <View>
                  <Text style={styles.gLabel}>Received</Text>
                  <Text style={[styles.gVal, styles.profitText]}>
                    {formatINR(item.amountReceived, { hidden: hideBalance })}
                  </Text>
                </View>
                <View>
                  <Text style={styles.gLabel}>Remaining</Text>
                  <Text style={styles.gVal}>{formatINR(remaining, { hidden: hideBalance })}</Text>
                </View>
              </View>

              {!!item.expectedReturnDate && (
                <View style={styles.dueRow}>
                  <Calendar
                    size={13}
                    color={overdue ? COLORS.expense : COLORS.textSecondary}
                    strokeWidth={2}
                  />
                  <Text style={[styles.dueText, overdue && styles.lossText]}>
                    Expected Return: {item.expectedReturnDate}
                  </Text>
                </View>
              )}

              {remaining > 0 && (
                <Pressable
                  onPress={() => {
                    setRepayLendTarget(item);
                    setPrincipalInput('');
                    setPayAccountId(accounts[0]?.id || null);
                    setErrorMsg('');
                  }}
                  style={styles.payBtn}>
                  <Text style={styles.payBtnText}>Record Amount Received</Text>
                </Pressable>
              )}
            </View>
          );
        })
      )}

      {/* Add Debt / Lending Modal */}
      <Modal visible={addVisible} transparent animationType="fade" onRequestClose={() => setAddVisible(false)}>
        <View style={styles.backdrop}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setAddVisible(false)} />
          <View style={styles.sheet}>
            <View style={styles.topRow}>
              <Text style={styles.sheetTitle}>
                {subTab === 'borrowed' ? 'Add Debt' : 'Record Money Lent'}
              </Text>
              <Pressable onPress={() => setAddVisible(false)}><X size={18} color={COLORS.textSecondary} /></Pressable>
            </View>
            <TextInput value={name} onChangeText={setName} placeholder={subTab === 'borrowed' ? 'Debt / Person Name *' : 'Person Name *'} placeholderTextColor={COLORS.textMuted} style={styles.input} />
            {subTab === 'borrowed' && (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipsRow}>
                {DEBT_TYPES.map((t) => (
                  <Pressable key={t} onPress={() => setDebtType(t)} style={[styles.chip, debtType === t && styles.chipActive]}>
                    <Text style={[styles.chipText, debtType === t && styles.chipTextActive]}>{t}</Text>
                  </Pressable>
                ))}
              </ScrollView>
            )}
            <TextInput value={amount} onChangeText={setAmount} placeholder="Amount (₹) *" keyboardType="numeric" placeholderTextColor={COLORS.textMuted} style={styles.input} />
            {subTab === 'borrowed' && (
              <>
                <TextInput
                  value={interestRate}
                  onChangeText={setInterestRate}
                  placeholder="Annual Interest Rate % (optional)"
                  keyboardType="numeric"
                  placeholderTextColor={COLORS.textMuted}
                  style={styles.input}
                />

                <View style={styles.switchRow}>
                  {[
                    { key: 'reducing', label: 'Reducing Balance' },
                    { key: 'flat', label: 'Flat Interest' },
                  ].map((m) => (
                    <Pressable
                      key={m.key}
                      onPress={() => setInterestMethod(m.key)}
                      style={[styles.switchBtn, interestMethod === m.key && styles.switchActive]}>
                      <Text
                        style={[
                          styles.switchText,
                          interestMethod === m.key && styles.switchTextActive,
                        ]}>
                        {m.label}
                      </Text>
                    </Pressable>
                  ))}
                </View>
                <Text style={styles.methodHint}>
                  {interestMethod === 'reducing'
                    ? 'Reducing Balance: Interest is calculated on the remaining principal each month.'
                    : 'Flat Interest: Interest is calculated on the full original principal for the entire tenure.'}
                </Text>

                <TextInput
                  value={durationMonths}
                  onChangeText={(txt) => {
                    const cleaned = txt.replace(/[^0-9]/g, '');
                    setDurationMonths(cleaned);
                    const n = Number(cleaned);
                    if (n > 0) {
                      setDueDate(addMonthsISO(startDate, n));
                    }
                  }}
                  placeholder="Loan Duration (months, e.g. 12)"
                  keyboardType="numeric"
                  placeholderTextColor={COLORS.textMuted}
                  style={styles.input}
                />

                {emiPreview?.isValid && (
                  <View style={styles.previewCard}>
                    <Text style={styles.previewTitle}>EMI Calculator Preview</Text>
                    <View style={styles.previewGrid}>
                      <View>
                        <Text style={styles.gLabel}>Monthly EMI</Text>
                        <Text style={styles.monthlyPayVal}>{formatINR(emiPreview.emi)}</Text>
                      </View>
                      <View>
                        <Text style={styles.gLabel}>Total Interest</Text>
                        <Text style={styles.monthlyVal}>{formatINR(emiPreview.totalInterest)}</Text>
                      </View>
                      <View>
                        <Text style={styles.gLabel}>Total Repayment</Text>
                        <Text style={styles.gVal}>{formatINR(emiPreview.totalRepayment)}</Text>
                      </View>
                    </View>
                    <Text style={styles.previewSub}>
                      Completion: {emiPreview.completionDate} • Next EMI: {emiPreview.nextEmiDate}
                    </Text>
                  </View>
                )}
              </>
            )}
            <Pressable
              onPress={() => setCalendarVisible(true)}
              style={styles.datePickerBtn}>
              <View style={styles.datePickerLeft}>
                <Calendar size={16} color={COLORS.primary} strokeWidth={2.1} />
                <Text style={dueDate ? styles.datePickerValue : styles.datePickerPlaceholder}>
                  {dueDate ||
                    (subTab === 'borrowed'
                      ? 'Select Due Date (Calendar)'
                      : 'Select Expected Return Date (Calendar)')}
                </Text>
              </View>
              {!!dueDate && (
                <Pressable
                  onPress={(e) => {
                    e.stopPropagation?.();
                    setDueDate('');
                  }}
                  hitSlop={8}>
                  <X size={15} color={COLORS.textMuted} />
                </Pressable>
              )}
            </Pressable>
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
            <Pressable onPress={handleSaveEntry} disabled={saving} style={styles.primaryBtn}>
              {saving ? <ActivityIndicator color={COLORS.textOnPrimary} /> : <Text style={styles.primaryBtnText}>Save</Text>}
            </Pressable>
          </View>
        </View>
      </Modal>

      {/* Debt Repayment Modal */}
      <Modal visible={Boolean(repayDebtTarget)} transparent animationType="fade" onRequestClose={() => setRepayDebtTarget(null)}>
        <View style={styles.backdrop}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setRepayDebtTarget(null)} />
          <View style={styles.sheet}>
            <View style={styles.topRow}>
              <Text style={styles.sheetTitle}>Repay {repayDebtTarget?.name}</Text>
              <Pressable onPress={() => setRepayDebtTarget(null)}><X size={18} color={COLORS.textSecondary} /></Pressable>
            </View>
            {repayDebtTarget && (() => {
              const remPrin = getDebtRemaining(repayDebtTarget);
              const { monthlyInterest, monthlyPayment } = getDebtMonthlyMetrics(repayDebtTarget, remPrin);
              const emiPrin = monthlyPayment ? Math.max(0, Math.round((monthlyPayment - monthlyInterest) * 100) / 100) : 0;
              return (
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipsRow}>
                  {monthlyPayment !== null && (
                    <Pressable
                      onPress={() => {
                        setPrincipalInput(String(Math.min(remPrin, emiPrin)));
                        setInterestInput(String(monthlyInterest));
                      }}
                      style={styles.chip}>
                      <Text style={styles.chipText}>Monthly EMI ({formatINR(monthlyPayment)})</Text>
                    </Pressable>
                  )}
                  <Pressable
                    onPress={() => {
                      setPrincipalInput('');
                      setInterestInput('0');
                    }}
                    style={styles.chip}>
                    <Text style={styles.chipText}>Extra Principal</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => {
                      setPrincipalInput(String(remPrin));
                      setInterestInput('0');
                    }}
                    style={styles.chip}>
                    <Text style={styles.chipText}>Pay Full ({formatINR(remPrin)})</Text>
                  </Pressable>
                </ScrollView>
              );
            })()}
            <TextInput value={principalInput} onChangeText={setPrincipalInput} placeholder="Principal Paid (₹)" keyboardType="numeric" placeholderTextColor={COLORS.textMuted} style={styles.input} />
            <TextInput value={interestInput} onChangeText={setInterestInput} placeholder="Interest Paid (₹, logged as expense)" keyboardType="numeric" placeholderTextColor={COLORS.textMuted} style={styles.input} />
            {accounts.length > 0 && (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipsRow}>
                {accounts.map((acc) => (
                  <Pressable key={acc.id} onPress={() => setPayAccountId(acc.id)} style={[styles.chip, payAccountId === acc.id && styles.chipActive]}>
                    <Text style={[styles.chipText, payAccountId === acc.id && styles.chipTextActive]}>{acc.name}</Text>
                  </Pressable>
                ))}
              </ScrollView>
            )}
            {!!errorMsg && <Text style={styles.errorText}>{errorMsg}</Text>}
            <Pressable onPress={handleDebtRepayment} disabled={saving} style={styles.primaryBtn}>
              <Text style={styles.primaryBtnText}>Confirm Repayment</Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      {/* Lending Repayment Modal */}
      <Modal visible={Boolean(repayLendTarget)} transparent animationType="fade" onRequestClose={() => setRepayLendTarget(null)}>
        <View style={styles.backdrop}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setRepayLendTarget(null)} />
          <View style={styles.sheet}>
            <View style={styles.topRow}>
              <Text style={styles.sheetTitle}>Receive from {repayLendTarget?.personName}</Text>
              <Pressable onPress={() => setRepayLendTarget(null)}><X size={18} color={COLORS.textSecondary} /></Pressable>
            </View>
            <TextInput value={principalInput} onChangeText={setPrincipalInput} placeholder="Amount Received (₹)" keyboardType="numeric" placeholderTextColor={COLORS.textMuted} style={styles.input} />
            {accounts.length > 0 && (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipsRow}>
                {accounts.map((acc) => (
                  <Pressable key={acc.id} onPress={() => setPayAccountId(acc.id)} style={[styles.chip, payAccountId === acc.id && styles.chipActive]}>
                    <Text style={[styles.chipText, payAccountId === acc.id && styles.chipTextActive]}>{acc.name}</Text>
                  </Pressable>
                ))}
              </ScrollView>
            )}
            {!!errorMsg && <Text style={styles.errorText}>{errorMsg}</Text>}
            <Pressable onPress={handleLendingRepayment} disabled={saving} style={styles.primaryBtn}>
              <Text style={styles.primaryBtnText}>Confirm Receipt</Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      <CalendarDatePickerModal
        visible={calendarVisible}
        title={subTab === 'borrowed' ? 'Select Due Date' : 'Select Expected Return Date'}
        selectedDate={dueDate}
        onSelectDate={(selected) => {
          setDueDate(selected);
          if (subTab === 'borrowed' && selected) {
            const months = diffMonthsBetween(startDate, selected);
            if (months > 0) setDurationMonths(String(months));
          }
        }}
        onClose={() => setCalendarVisible(false)}
      />

      <DebtDetailModal
        visible={Boolean(detailDebt)}
        uid={uid}
        debt={detailDebt}
        hideBalance={hideBalance}
        onClose={() => setDetailDebt(null)}
        onPressRepay={(d) => {
          setDetailDebt(null);
          setRepayDebtTarget(d);
          setPrincipalInput('');
          setInterestInput('');
          setPayAccountId(accounts[0]?.id || null);
          setErrorMsg('');
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: SPACING.md },
  summaryRow: { flexDirection: 'row', gap: SPACING.sm },
  summaryBox: { flex: 1, backgroundColor: COLORS.surface, borderRadius: RADIUS.lg, padding: SPACING.md, borderWidth: 1, borderColor: COLORS.border, ...SHADOWS.card },
  sumLabel: { fontSize: 11, color: COLORS.textMuted, fontWeight: '600' },
  sumVal: { fontSize: 17, fontWeight: '800', marginTop: 2 },
  profitText: { color: COLORS.income },
  lossText: { color: COLORS.expense },
  switchRow: { flexDirection: 'row', backgroundColor: COLORS.surfaceMuted, borderRadius: RADIUS.md, padding: 4, gap: 4 },
  switchBtn: { flex: 1, paddingVertical: 8, borderRadius: RADIUS.sm, alignItems: 'center' },
  switchActive: { backgroundColor: COLORS.surface, ...SHADOWS.card },
  switchText: { fontSize: 12, fontWeight: '600', color: COLORS.textMuted },
  switchTextActive: { color: COLORS.primaryDark, fontWeight: '700' },
  actionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: COLORS.textPrimary },
  addBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: COLORS.primary, paddingHorizontal: 12, paddingVertical: 8, borderRadius: RADIUS.pill },
  addBtnText: { fontSize: 12, fontWeight: '700', color: COLORS.textOnPrimary },
  emptyCard: { backgroundColor: COLORS.surface, borderRadius: RADIUS.lg, padding: SPACING.xl, alignItems: 'center', borderWidth: 1, borderColor: COLORS.border, gap: 4 },
  emptyTitle: { fontSize: 14, fontWeight: '700', color: COLORS.textPrimary },
  emptySub: { fontSize: 12, color: COLORS.textMuted, textAlign: 'center' },
  card: { backgroundColor: COLORS.surface, borderRadius: RADIUS.lg, padding: SPACING.md, borderWidth: 1, borderColor: COLORS.border, gap: SPACING.sm, ...SHADOWS.card },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  meta: { flex: 1 },
  name: { fontSize: 14, fontWeight: '700', color: COLORS.textPrimary },
  sub: { fontSize: 11, color: COLORS.textMuted },
  grid: { flexDirection: 'row', justifyContent: 'space-between', backgroundColor: COLORS.background, padding: SPACING.sm, borderRadius: RADIUS.md },
  gLabel: { fontSize: 10, color: COLORS.textMuted },
  gVal: { fontSize: 13, fontWeight: '700', color: COLORS.textPrimary },
  cardActions: { flexDirection: 'row', gap: SPACING.sm, marginTop: 2 },
  detailBtn: { flex: 1, backgroundColor: COLORS.primaryLight, borderRadius: RADIUS.md, paddingVertical: 10, alignItems: 'center' },
  detailBtnText: { fontSize: 12, fontWeight: '700', color: COLORS.primaryDark },
  methodHint: { fontSize: 11, color: COLORS.textMuted, lineHeight: 15 },
  previewCard: { backgroundColor: COLORS.primaryLight, borderRadius: RADIUS.md, padding: SPACING.sm, gap: 6 },
  previewTitle: { fontSize: 12, fontWeight: '800', color: COLORS.primaryDark },
  previewGrid: { flexDirection: 'row', justifyContent: 'space-between' },
  previewSub: { fontSize: 11, color: COLORS.textSecondary, fontWeight: '600' },
  monthlyRow: { flexDirection: 'row', gap: SPACING.sm },
  monthlyChip: { flex: 1, backgroundColor: COLORS.primaryLight, borderRadius: RADIUS.md, padding: SPACING.sm },
  monthlyVal: { fontSize: 13, fontWeight: '700', color: COLORS.expense, marginTop: 1 },
  monthlyPayVal: { fontSize: 13, fontWeight: '700', color: COLORS.primaryDark, marginTop: 1 },
  dueRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  dueText: { fontSize: 11, fontWeight: '600', color: COLORS.textSecondary },
  datePickerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: RADIUS.md,
    paddingHorizontal: 12,
    paddingVertical: 11,
  },
  datePickerLeft: { flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 },
  datePickerValue: { fontSize: 13, fontWeight: '600', color: COLORS.textPrimary },
  datePickerPlaceholder: { fontSize: 13, color: COLORS.textMuted },
  payBtn: { backgroundColor: COLORS.primaryLight, paddingVertical: 8, borderRadius: RADIUS.md, alignItems: 'center' },
  payBtnText: { fontSize: 12, fontWeight: '700', color: COLORS.primaryDark },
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
