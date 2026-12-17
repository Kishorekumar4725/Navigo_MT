import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  updateDoc,
} from 'firebase/firestore';

import { db } from '@/config/firebase';

/**
 * Firestore service for Navigo_MT Investments, SIP Plans, Debts, and Lending.
 * Reuses the existing Firebase `db` instance and `users/{uid}` hierarchy.
 */

function safeNum(val) {
  const n = Number(val);
  return Number.isFinite(n) ? n : 0;
}

function advanceDateByFrequency(dateStr, frequency = 'Monthly') {
  const base = dateStr ? new Date(dateStr) : new Date();
  const d = Number.isNaN(base.getTime()) ? new Date() : new Date(base);
  const f = (frequency || 'Monthly').toLowerCase();
  if (f === 'weekly') d.setDate(d.getDate() + 7);
  else if (f === 'quarterly') d.setMonth(d.getMonth() + 3);
  else if (f === 'yearly') d.setFullYear(d.getFullYear() + 1);
  else d.setMonth(d.getMonth() + 1);
  return d.toISOString().slice(0, 10);
}

export function subscribeToWealthData(
  uid,
  {
    onInvestments,
    onSipPlans,
    onInvestmentTxs,
    onDebts,
    onDebtPayments,
    onLending,
    onLendingPayments,
    onError,
  }
) {
  const subs = [];

  const listen = (subName, orderField, mapper, cb) => {
    if (!cb) return;
    const q = query(collection(db, 'users', uid, subName), orderBy(orderField, 'desc'));
    subs.push(
      onSnapshot(
        q,
        (snap) => cb(snap.docs.map(mapper)),
        (err) => onError?.(err)
      )
    );
  };

  listen(
    'investments',
    'createdAt',
    (d) => {
      const data = d.data();
      return {
        id: d.id,
        name: data.name || '',
        investmentType: data.investmentType || 'Other Investments',
        companyName: data.companyName || '',
        symbol: data.symbol || '',
        investedAmount: safeNum(data.investedAmount),
        units: safeNum(data.units),
        purchasePrice: safeNum(data.purchasePrice),
        currentPrice: safeNum(data.currentPrice || data.purchasePrice),
        purchaseDate: data.purchaseDate || '',
        linkedAccountId: data.linkedAccountId || null,
        linkedAccountName: data.linkedAccountName || '',
        notes: data.notes || '',
        priceUpdatedAt: data.priceUpdatedAt || null,
        createdAt: data.createdAt || null,
      };
    },
    onInvestments
  );

  listen(
    'sipPlans',
    'createdAt',
    (d) => {
      const data = d.data();
      return {
        id: d.id,
        fundName: data.fundName || '',
        fundCategory: data.fundCategory || 'Equity',
        monthlyAmount: safeNum(data.monthlyAmount),
        startDate: data.startDate || '',
        frequency: data.frequency || 'Monthly',
        nextSipDate: data.nextSipDate || '',
        totalInvested: safeNum(data.totalInvested),
        instalmentsPaid: safeNum(data.instalmentsPaid),
        currentNav: safeNum(data.currentNav),
        totalUnits: safeNum(data.totalUnits),
        status: data.status || 'active',
        linkedAccountId: data.linkedAccountId || null,
        navUpdatedAt: data.navUpdatedAt || null,
        createdAt: data.createdAt || null,
      };
    },
    onSipPlans
  );

  listen(
    'investmentTransactions',
    'createdAt',
    (d) => ({ id: d.id, ...d.data() }),
    onInvestmentTxs
  );

  listen(
    'debts',
    'createdAt',
    (d) => {
      const data = d.data();
      return {
        id: d.id,
        name: data.name || '',
        debtType: data.debtType || 'Personal Loan',
        totalAmount: safeNum(data.totalAmount),
        principalRepaid: safeNum(data.principalRepaid),
        interestPaidTotal: safeNum(data.interestPaidTotal),
        interestRate: safeNum(data.interestRate),
        interestMethod: data.interestMethod || 'reducing',
        startDate: data.startDate || data.borrowingDate || '',
        durationMonths: safeNum(data.durationMonths),
        emiAmount: safeNum(data.emiAmount),
        totalInterestPayable: safeNum(data.totalInterestPayable),
        totalRepaymentAmount: safeNum(data.totalRepaymentAmount),
        borrowingDate: data.borrowingDate || '',
        dueDate: data.dueDate || '',
        linkedAccountId: data.linkedAccountId || null,
        notes: data.notes || '',
        status: data.status || 'active',
        createdAt: data.createdAt || null,
      };
    },
    onDebts
  );

  listen(
    'debtPayments',
    'createdAt',
    (d) => ({ id: d.id, ...d.data() }),
    onDebtPayments
  );

  listen(
    'lending',
    'createdAt',
    (d) => {
      const data = d.data();
      return {
        id: d.id,
        personName: data.personName || '',
        amountLent: safeNum(data.amountLent),
        amountReceived: safeNum(data.amountReceived),
        lendingDate: data.lendingDate || '',
        expectedReturnDate: data.expectedReturnDate || '',
        linkedAccountId: data.linkedAccountId || null,
        notes: data.notes || '',
        status: data.status || 'Pending',
        createdAt: data.createdAt || null,
      };
    },
    onLending
  );

  listen(
    'lendingPayments',
    'createdAt',
    (d) => ({ id: d.id, ...d.data() }),
    onLendingPayments
  );

  return () => subs.forEach((unsub) => unsub());
}

// ---------------------------------------------------------------------------
// Investments (Rule: reduces cash/account balance, NOT a consumption expense)
// ---------------------------------------------------------------------------

export async function addInvestmentAtomic(
  uid,
  {
    name,
    investmentType,
    companyName = '',
    symbol = '',
    investedAmount,
    units = 0,
    purchasePrice = 0,
    purchaseDate = '',
    linkedAccountId = null,
    linkedAccountName = '',
    notes = '',
  }
) {
  const amt = safeNum(investedAmount);
  if (!uid || !name?.trim() || amt <= 0) {
    throw new Error('Investment name and a valid amount are required.');
  }

  const invRef = doc(collection(db, 'users', uid, 'investments'));
  const invTxRef = doc(collection(db, 'users', uid, 'investmentTransactions'));
  const effectiveUnits = safeNum(units) || (safeNum(purchasePrice) > 0 ? amt / safeNum(purchasePrice) : 1);
  const effectivePrice = safeNum(purchasePrice) || (effectiveUnits > 0 ? amt / effectiveUnits : amt);

  await runTransaction(db, async (tx) => {
    if (linkedAccountId) {
      const accRef = doc(db, 'users', uid, 'accounts', linkedAccountId);
      const accSnap = await tx.get(accRef);
      if (!accSnap.exists()) throw new Error('Linked account not found.');
      const curBal = safeNum(accSnap.data().balance);
      if (curBal < amt) {
        throw new Error(`Insufficient balance in ${accSnap.data().name || 'selected account'}.`);
      }
      tx.update(accRef, { balance: curBal - amt });
    }

    tx.set(invRef, {
      name: name.trim(),
      investmentType: investmentType || 'Other Investments',
      companyName: companyName.trim(),
      symbol: symbol.trim().toUpperCase(),
      investedAmount: amt,
      units: effectiveUnits,
      purchasePrice: effectivePrice,
      currentPrice: effectivePrice,
      purchaseDate: purchaseDate.trim() || new Date().toISOString().slice(0, 10),
      linkedAccountId: linkedAccountId || null,
      linkedAccountName: linkedAccountName || '',
      notes: notes.trim(),
      priceUpdatedAt: new Date().toISOString(),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    tx.set(invTxRef, {
      investmentId: invRef.id,
      investmentName: name.trim(),
      investmentType: investmentType || 'Other Investments',
      kind: 'purchase',
      amount: amt,
      units: effectiveUnits,
      price: effectivePrice,
      date: purchaseDate.trim() || new Date().toISOString().slice(0, 10),
      linkedAccountId: linkedAccountId || null,
      createdAt: serverTimestamp(),
    });
  });

  return invRef.id;
}

export async function updateInvestmentPrice(uid, investmentId, currentPrice) {
  const price = safeNum(currentPrice);
  if (price < 0) throw new Error('Market price must be valid.');
  await updateDoc(doc(db, 'users', uid, 'investments', investmentId), {
    currentPrice: price,
    priceUpdatedAt: new Date().toISOString(),
    updatedAt: serverTimestamp(),
  });
}

export async function deleteInvestment(uid, investmentId) {
  await deleteDoc(doc(db, 'users', uid, 'investments', investmentId));
}

// ---------------------------------------------------------------------------
// SIP Plans
// ---------------------------------------------------------------------------

export async function addSipPlan(
  uid,
  {
    fundName,
    fundCategory = 'Equity',
    monthlyAmount,
    startDate = '',
    frequency = 'Monthly',
    currentNav = 0,
    linkedAccountId = null,
  }
) {
  const amt = safeNum(monthlyAmount);
  if (!uid || !fundName?.trim() || amt <= 0) {
    throw new Error('Fund name and SIP amount are required.');
  }
  const start = startDate.trim() || new Date().toISOString().slice(0, 10);
  const docRef = await addDoc(collection(db, 'users', uid, 'sipPlans'), {
    fundName: fundName.trim(),
    fundCategory,
    monthlyAmount: amt,
    startDate: start,
    frequency,
    nextSipDate: advanceDateByFrequency(start, frequency),
    totalInvested: 0,
    instalmentsPaid: 0,
    currentNav: safeNum(currentNav),
    totalUnits: 0,
    status: 'active',
    linkedAccountId: linkedAccountId || null,
    navUpdatedAt: currentNav ? new Date().toISOString() : null,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return docRef.id;
}

export async function recordSipInstalmentAtomic(
  uid,
  { sip, amount, nav, date = '', linkedAccountId = null }
) {
  const amt = safeNum(amount || sip.monthlyAmount);
  const effectiveNav = safeNum(nav || sip.currentNav);
  if (amt <= 0) throw new Error('Instalment amount must be greater than zero.');

  const unitsAdded = effectiveNav > 0 ? amt / effectiveNav : 0;
  const sipRef = doc(db, 'users', uid, 'sipPlans', sip.id);
  const txRef = doc(collection(db, 'users', uid, 'investmentTransactions'));

  await runTransaction(db, async (tx) => {
    let accRef = null;
    let curBal = 0;
    if (linkedAccountId) {
      accRef = doc(db, 'users', uid, 'accounts', linkedAccountId);
      const accSnap = await tx.get(accRef);
      if (!accSnap.exists()) throw new Error('Linked account not found.');
      curBal = safeNum(accSnap.data().balance);
      if (curBal < amt) {
        throw new Error(`Insufficient balance in ${accSnap.data().name || 'selected account'}.`);
      }
    }

    const sipSnap = await tx.get(sipRef);
    if (!sipSnap.exists()) throw new Error('SIP plan not found.');
    const cur = sipSnap.data();

    if (accRef) {
      tx.update(accRef, { balance: curBal - amt });
    }

    tx.update(sipRef, {
      totalInvested: safeNum(cur.totalInvested) + amt,
      instalmentsPaid: safeNum(cur.instalmentsPaid) + 1,
      totalUnits: safeNum(cur.totalUnits) + unitsAdded,
      currentNav: effectiveNav > 0 ? effectiveNav : safeNum(cur.currentNav),
      navUpdatedAt: effectiveNav > 0 ? new Date().toISOString() : cur.navUpdatedAt || null,
      nextSipDate: advanceDateByFrequency(cur.nextSipDate || date, cur.frequency),
      updatedAt: serverTimestamp(),
    });

    tx.set(txRef, {
      sipId: sip.id,
      investmentName: sip.fundName,
      investmentType: 'SIP',
      kind: 'sip_instalment',
      amount: amt,
      units: unitsAdded,
      price: effectiveNav,
      date: date.trim() || new Date().toISOString().slice(0, 10),
      linkedAccountId: linkedAccountId || null,
      createdAt: serverTimestamp(),
    });
  });
}

export async function updateSipStatus(uid, sipId, status) {
  await updateDoc(doc(db, 'users', uid, 'sipPlans', sipId), {
    status,
    updatedAt: serverTimestamp(),
  });
}

export async function updateSipNav(uid, sipId, currentNav) {
  await updateDoc(doc(db, 'users', uid, 'sipPlans', sipId), {
    currentNav: safeNum(currentNav),
    navUpdatedAt: new Date().toISOString(),
    updatedAt: serverTimestamp(),
  });
}

// ---------------------------------------------------------------------------
// Debts & Borrowings (Rule: borrowed money is NOT income; interest IS expense)
// ---------------------------------------------------------------------------

export async function addDebtAtomic(
  uid,
  {
    name,
    debtType,
    totalAmount,
    interestRate = 0,
    interestMethod = 'reducing',
    startDate = '',
    durationMonths = 0,
    emiAmount = 0,
    totalInterestPayable = 0,
    totalRepaymentAmount = 0,
    borrowingDate = '',
    dueDate = '',
    linkedAccountId = null,
    creditAccount = false,
    notes = '',
  }
) {
  const amt = safeNum(totalAmount);
  if (!uid || !name?.trim() || amt <= 0) {
    throw new Error('Debt name and a valid amount are required.');
  }

  const debtRef = doc(collection(db, 'users', uid, 'debts'));
  const resolvedBorrowDate =
    startDate.trim() || borrowingDate.trim() || new Date().toISOString().slice(0, 10);

  await runTransaction(db, async (tx) => {
    let creditedAccountName = '';
    if (linkedAccountId && creditAccount) {
      const accRef = doc(db, 'users', uid, 'accounts', linkedAccountId);
      const accSnap = await tx.get(accRef);
      if (accSnap.exists()) {
        creditedAccountName = accSnap.data().name || 'Account';
        tx.update(accRef, { balance: safeNum(accSnap.data().balance) + amt });
      }
    }

    tx.set(debtRef, {
      name: name.trim(),
      debtType: debtType || 'Personal Loan',
      totalAmount: amt,
      principalRepaid: 0,
      interestPaidTotal: 0,
      interestRate: safeNum(interestRate),
      interestMethod: interestMethod === 'flat' ? 'flat' : 'reducing',
      startDate: resolvedBorrowDate,
      durationMonths: safeNum(durationMonths),
      emiAmount: safeNum(emiAmount),
      totalInterestPayable: safeNum(totalInterestPayable),
      totalRepaymentAmount: safeNum(totalRepaymentAmount) || amt,
      borrowingDate: resolvedBorrowDate,
      dueDate: dueDate.trim(),
      linkedAccountId: linkedAccountId || null,
      notes: notes.trim(),
      status: 'active',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    if (linkedAccountId && creditAccount && creditedAccountName) {
      const recentTxRef = doc(collection(db, 'users', uid, 'transactions'));
      tx.set(recentTxRef, {
        title: `Borrowed: ${name.trim()}`,
        amount: amt,
        type: 'debt',
        category: debtType || 'Debt',
        account: creditedAccountName,
        accountId: linkedAccountId,
        date: resolvedBorrowDate,
        description: notes.trim() || 'Debt credited to account',
        icon: 'transfer',
        occurredAt: new Date().toISOString(),
        createdAt: serverTimestamp(),
      });
    }
  });

  return debtRef.id;
}

export async function recordDebtPaymentAtomic(
  uid,
  { debt, principalPaid, interestPaid = 0, date = '', linkedAccountId = null, notes = '' }
) {
  const principal = safeNum(principalPaid);
  const interest = safeNum(interestPaid);
  const totalOutflow = principal + interest;
  if (totalOutflow <= 0) throw new Error('Enter a valid repayment or interest amount.');

  const debtRef = doc(db, 'users', uid, 'debts', debt.id);
  const payRef = doc(collection(db, 'users', uid, 'debtPayments'));

  await runTransaction(db, async (tx) => {
    const debtSnap = await tx.get(debtRef);
    if (!debtSnap.exists()) throw new Error('Debt record not found.');
    const curDebt = debtSnap.data();
    const curRepaid = safeNum(curDebt.principalRepaid);
    const totalAmt = safeNum(curDebt.totalAmount);
    const remaining = Math.max(0, totalAmt - curRepaid);

    if (principal > remaining) {
      throw new Error(`Principal repayment exceeds remaining balance of ₹${remaining}.`);
    }

    let accountName = 'Manual';
    if (linkedAccountId) {
      const accRef = doc(db, 'users', uid, 'accounts', linkedAccountId);
      const accSnap = await tx.get(accRef);
      if (!accSnap.exists()) throw new Error('Linked account not found.');
      const curBal = safeNum(accSnap.data().balance);
      if (curBal < totalOutflow) {
        throw new Error(`Insufficient balance in ${accSnap.data().name || 'selected account'}.`);
      }
      accountName = accSnap.data().name || 'Account';
      tx.update(accRef, { balance: curBal - totalOutflow });
    }

    const nextRepaid = curRepaid + principal;
    tx.update(debtRef, {
      principalRepaid: nextRepaid,
      interestPaidTotal: safeNum(curDebt.interestPaidTotal) + interest,
      status: nextRepaid >= totalAmt ? 'paid' : 'active',
      updatedAt: serverTimestamp(),
    });

    tx.set(payRef, {
      debtId: debt.id,
      debtName: debt.name,
      principalPaid: principal,
      interestPaid: interest,
      date: date.trim() || new Date().toISOString().slice(0, 10),
      linkedAccountId: linkedAccountId || null,
      notes: notes.trim(),
      createdAt: serverTimestamp(),
    });

    // Principal repayment through a linked account appears in recent transactions (not counted as expense)
    if (linkedAccountId && principal > 0) {
      const principalTxRef = doc(collection(db, 'users', uid, 'transactions'));
      tx.set(principalTxRef, {
        title: `Debt Repaid: ${debt.name}`,
        amount: principal,
        type: 'debt_repayment',
        category: 'Debt Repayment',
        account: accountName,
        accountId: linkedAccountId,
        date: date.trim() || new Date().toISOString().slice(0, 10),
        description: notes.trim() || `Principal repayment for ${debt.name}`,
        icon: 'transfer',
        occurredAt: new Date().toISOString(),
        createdAt: serverTimestamp(),
      });
    }

    // Interest paid is recorded as an expense in transactions (Rule #8)
    if (interest > 0) {
      const expTxRef = doc(collection(db, 'users', uid, 'transactions'));
      tx.set(expTxRef, {
        title: `Interest: ${debt.name}`,
        amount: interest,
        type: 'expense',
        category: 'Bills and Utilities',
        account: accountName,
        accountId: linkedAccountId || null,
        date: date.trim() || new Date().toISOString().slice(0, 10),
        description: `Loan interest payment for ${debt.name}`,
        icon: 'receipt',
        occurredAt: new Date().toISOString(),
        createdAt: serverTimestamp(),
      });
    }
  });
}

export async function deleteDebt(uid, debtId) {
  await deleteDoc(doc(db, 'users', uid, 'debts', debtId));
}

export function subscribeDebtPayments(uid, debtId, callback) {
  if (!uid || !debtId) {
    callback([]);
    return () => {};
  }
  const q = query(
    collection(db, 'users', uid, 'debtPayments'),
    orderBy('createdAt', 'desc')
  );
  return onSnapshot(q, (snap) => {
    const items = snap.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .filter((p) => p.debtId === debtId);
    callback(items);
  });
}

// ---------------------------------------------------------------------------
// Money Lending / Receivables (NOT expense/income)
// ---------------------------------------------------------------------------

export async function addLendingAtomic(
  uid,
  { personName, amountLent, lendingDate = '', expectedReturnDate = '', linkedAccountId = null, notes = '' }
) {
  const amt = safeNum(amountLent);
  if (!uid || !personName?.trim() || amt <= 0) {
    throw new Error('Person name and amount lent are required.');
  }

  const lendRef = doc(collection(db, 'users', uid, 'lending'));
  const resolvedLendDate = lendingDate.trim() || new Date().toISOString().slice(0, 10);

  await runTransaction(db, async (tx) => {
    let linkedAccountName = '';
    if (linkedAccountId) {
      const accRef = doc(db, 'users', uid, 'accounts', linkedAccountId);
      const accSnap = await tx.get(accRef);
      if (!accSnap.exists()) throw new Error('Linked account not found.');
      const curBal = safeNum(accSnap.data().balance);
      if (curBal < amt) {
        throw new Error(`Insufficient balance in ${accSnap.data().name || 'selected account'}.`);
      }
      linkedAccountName = accSnap.data().name || 'Account';
      tx.update(accRef, { balance: curBal - amt });
    }

    tx.set(lendRef, {
      personName: personName.trim(),
      amountLent: amt,
      amountReceived: 0,
      lendingDate: resolvedLendDate,
      expectedReturnDate: expectedReturnDate.trim(),
      linkedAccountId: linkedAccountId || null,
      notes: notes.trim(),
      status: 'Pending',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    if (linkedAccountId && linkedAccountName) {
      const recentTxRef = doc(collection(db, 'users', uid, 'transactions'));
      tx.set(recentTxRef, {
        title: `Lent to ${personName.trim()}`,
        amount: amt,
        type: 'lending',
        category: 'Money Lent',
        account: linkedAccountName,
        accountId: linkedAccountId,
        date: resolvedLendDate,
        description: notes.trim() || 'Money lent from account',
        icon: 'transfer',
        occurredAt: new Date().toISOString(),
        createdAt: serverTimestamp(),
      });
    }
  });

  return lendRef.id;
}

export async function recordLendingRepaymentAtomic(
  uid,
  { lending, amountReceived, date = '', linkedAccountId = null, notes = '' }
) {
  const amt = safeNum(amountReceived);
  if (amt <= 0) throw new Error('Amount received must be greater than zero.');

  const lendRef = doc(db, 'users', uid, 'lending', lending.id);
  const payRef = doc(collection(db, 'users', uid, 'lendingPayments'));

  await runTransaction(db, async (tx) => {
    const snap = await tx.get(lendRef);
    if (!snap.exists()) throw new Error('Lending record not found.');
    const cur = snap.data();
    const lent = safeNum(cur.amountLent);
    const already = safeNum(cur.amountReceived);
    const remaining = Math.max(0, lent - already);

    if (amt > remaining) {
      throw new Error(`Amount exceeds remaining receivable of ₹${remaining}.`);
    }

    let linkedAccountName = '';
    if (linkedAccountId) {
      const accRef = doc(db, 'users', uid, 'accounts', linkedAccountId);
      const accSnap = await tx.get(accRef);
      if (accSnap.exists()) {
        linkedAccountName = accSnap.data().name || 'Account';
        tx.update(accRef, { balance: safeNum(accSnap.data().balance) + amt });
      }
    }

    const nextReceived = already + amt;
    const nextStatus =
      nextReceived >= lent ? 'Repaid' : nextReceived > 0 ? 'Partially Repaid' : 'Pending';

    tx.update(lendRef, {
      amountReceived: nextReceived,
      status: nextStatus,
      updatedAt: serverTimestamp(),
    });

    const resolvedDate = date.trim() || new Date().toISOString().slice(0, 10);

    tx.set(payRef, {
      lendingId: lending.id,
      personName: lending.personName,
      amountReceived: amt,
      date: resolvedDate,
      linkedAccountId: linkedAccountId || null,
      notes: notes.trim(),
      createdAt: serverTimestamp(),
    });

    if (linkedAccountId && linkedAccountName) {
      const recentTxRef = doc(collection(db, 'users', uid, 'transactions'));
      tx.set(recentTxRef, {
        title: `Repaid by ${lending.personName}`,
        amount: amt,
        type: 'lending_repayment',
        category: 'Lending Repayment',
        account: linkedAccountName,
        accountId: linkedAccountId,
        date: resolvedDate,
        description: notes.trim() || `Repayment received from ${lending.personName}`,
        icon: 'transfer',
        occurredAt: new Date().toISOString(),
        createdAt: serverTimestamp(),
      });
    }
  });
}

export async function deleteLending(uid, lendingId) {
  await deleteDoc(doc(db, 'users', uid, 'lending', lendingId));
}
