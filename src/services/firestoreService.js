import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';

import { db } from '@/config/firebase';
import { formatTransactionTime } from '@/utils/formatters';

const ACCOUNT_TYPE_ICON_MAP = {
  Savings: 'landmark',
  Current: 'building',
  'Cash Wallet': 'banknote',
  'UPI Wallet': 'smartphone',
};

export function getIconForAccountType(accountType) {
  return ACCOUNT_TYPE_ICON_MAP[accountType] || 'landmark';
}

function mapAccountDoc(docSnap) {
  const data = docSnap.data();
  const accountType = data.accountType || data.type || 'Savings';
  return {
    id: docSnap.id,
    name: data.name,
    accountType,
    type: accountType,
    balance: Number(data.balance) || 0,
    icon: data.icon || getIconForAccountType(accountType),
  };
}

function mapTaskDoc(docSnap) {
  const data = docSnap.data();
  const isCompleted = Boolean(data.isCompleted ?? data.completed);
  return {
    id: docSnap.id,
    title: data.title || '',
    description: data.description || '',
    dueDate: data.dueDate ?? '',
    dueTime: data.dueTime ?? '',
    priority: data.priority || 'Medium',
    isCompleted,
    completed: isCompleted,
    status: data.status || (isCompleted ? 'completed' : 'pending'),
    completedAt: data.completedAt || null,
    createdAt: data.createdAt || null,
    updatedAt: data.updatedAt || null,
  };
}

function mapTransactionDoc(docSnap) {
  const data = docSnap.data();
  const timestampSource = data.createdAt || data.occurredAt;
  return {
    id: docSnap.id,
    title: data.title || 'Transaction',
    category: data.category || 'Expense',
    account: data.account || 'Account',
    accountId: data.accountId || null,
    fromAccountId: data.fromAccountId || data.accountId || null,
    toAccount: data.toAccount || null,
    toAccountId: data.toAccountId || null,
    amount: Number(data.amount) || 0,
    type: data.type || 'expense',
    date: data.date || '',
    description: data.description || '',
    icon: data.icon || 'receipt',
    createdAt: data.createdAt || null,
    occurredAt: data.occurredAt || null,
    time: formatTransactionTime(timestampSource),
  };
}

/**
 * Creates the initial Firestore user document immediately after signup.
 */
export async function createUserOnboardingDoc(uid, { name, email }) {
  const userRef = doc(db, 'users', uid);
  await setDoc(userRef, {
    uid,
    name: name || '',
    email: email || '',
    onboardingCompleted: false,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
}

/**
 * Resolves whether the user has completed onboarding.
 * Missing user documents (existing pre-Firestore accounts) default to true
 * so existing users go straight to the Dashboard.
 */
export async function getUserOnboardingStatus(uid) {
  const userRef = doc(db, 'users', uid);
  const snapshot = await getDoc(userRef);
  if (!snapshot.exists()) {
    return true;
  }
  const data = snapshot.data();
  if (typeof data?.onboardingCompleted === 'boolean') {
    return data.onboardingCompleted;
  }
  return true;
}

/**
 * Ensures existing users logging in have a Firestore profile doc with onboardingCompleted: true
 * if they were created before Firestore onboarding tracking existed.
 */
export async function ensureExistingUserOnboarding(uid, { name, email }) {
  const userRef = doc(db, 'users', uid);
  const snapshot = await getDoc(userRef);

  if (!snapshot.exists()) {
    await setDoc(userRef, {
      uid,
      name: name || '',
      email: email || '',
      onboardingCompleted: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return true;
  }

  const data = snapshot.data();
  return typeof data?.onboardingCompleted === 'boolean' ? data.onboardingCompleted : true;
}

/**
 * Saves optional accounts and tasks under users/{uid} and marks onboardingCompleted: true.
 */
export async function completeUserOnboarding(uid, { accounts = [], tasks = [] }) {
  const batch = writeBatch(db);
  const userRef = doc(db, 'users', uid);
  const accountsCollection = collection(db, 'users', uid, 'accounts');
  const tasksCollection = collection(db, 'users', uid, 'tasks');

  accounts.forEach((account) => {
    const accountRef = doc(accountsCollection);
    batch.set(accountRef, {
      name: account.name,
      accountType: account.accountType,
      type: account.accountType,
      balance: Number(account.balance) || 0,
      icon: getIconForAccountType(account.accountType),
      createdAt: serverTimestamp(),
    });
  });

  tasks.forEach((task) => {
    const taskRef = doc(tasksCollection);
    batch.set(taskRef, {
      title: task.title,
      description: task.description || '',
      dueDate: task.dueDate || '',
      dueTime: task.dueTime || '',
      priority: task.priority || 'Medium',
      isCompleted: false,
      completed: false,
      status: 'pending',
      completedAt: null,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  });

  batch.set(
    userRef,
    {
      onboardingCompleted: true,
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );

  await batch.commit();
}

/**
 * Fetches user-owned accounts and tasks stored under users/{uid} in Firestore.
 */
export async function fetchUserDashboardData(uid) {
  const accountsQuery = query(
    collection(db, 'users', uid, 'accounts'),
    orderBy('createdAt', 'asc')
  );
  const tasksQuery = query(
    collection(db, 'users', uid, 'tasks'),
    orderBy('createdAt', 'desc')
  );
  const transactionsQuery = query(
    collection(db, 'users', uid, 'transactions'),
    orderBy('createdAt', 'desc'),
    limit(100)
  );

  const [accountsSnap, tasksSnap, transactionsSnap] = await Promise.all([
    getDocs(accountsQuery),
    getDocs(tasksQuery),
    getDocs(transactionsQuery),
  ]);

  return {
    accounts: accountsSnap.docs.map(mapAccountDoc),
    tasks: tasksSnap.docs.map(mapTaskDoc),
    transactions: transactionsSnap.docs.map(mapTransactionDoc),
  };
}

/**
 * Subscribes in real time to accounts, tasks, and transactions under users/{uid}.
 */
export function subscribeToUserDashboardData(
  uid,
  { onAccounts, onTasks, onTransactions, onError }
) {
  const accountsQuery = query(
    collection(db, 'users', uid, 'accounts'),
    orderBy('createdAt', 'asc')
  );
  const tasksQuery = query(
    collection(db, 'users', uid, 'tasks'),
    orderBy('createdAt', 'desc')
  );
  const transactionsQuery = query(
    collection(db, 'users', uid, 'transactions'),
    orderBy('createdAt', 'desc'),
    limit(150)
  );

  const unsubAccounts = onSnapshot(
    accountsQuery,
    (snapshot) => onAccounts?.(snapshot.docs.map(mapAccountDoc)),
    (err) => onError?.(err)
  );

  const unsubTasks = onSnapshot(
    tasksQuery,
    (snapshot) => onTasks?.(snapshot.docs.map(mapTaskDoc)),
    (err) => onError?.(err)
  );

  const unsubTransactions = onSnapshot(
    transactionsQuery,
    (snapshot) => onTransactions?.(snapshot.docs.map(mapTransactionDoc)),
    (err) => onError?.(err)
  );

  return () => {
    unsubAccounts();
    unsubTasks();
    unsubTransactions();
  };
}

/**
 * Atomically records a transaction in users/{uid}/transactions and updates account balance(s).
 */
export async function recordUserTransaction(
  uid,
  {
    title,
    category,
    accountName,
    accountId,
    toAccountName = null,
    toAccountId = null,
    amount,
    type,
    icon,
    accountUpdates = [],
  }
) {
  const batch = writeBatch(db);
  const txRef = doc(collection(db, 'users', uid, 'transactions'));

  batch.set(txRef, {
    title,
    category,
    account: accountName,
    accountId,
    toAccount: toAccountName,
    toAccountId,
    amount: Number(amount) || 0,
    type,
    icon,
    occurredAt: new Date().toISOString(),
    createdAt: serverTimestamp(),
  });

  accountUpdates.forEach(({ id, balance }) => {
    const accountRef = doc(db, 'users', uid, 'accounts', id);
    batch.update(accountRef, { balance: Number(balance) || 0 });
  });

  await batch.commit();
  return txRef.id;
}

/**
 * Atomically executes an internal transfer between two user-owned accounts using Firestore runTransaction.
 * Validates account ownership, distinct accounts, and sufficient balance before committing.
 */
export async function executeInternalTransfer(
  uid,
  { fromAccountId, toAccountId, amount, date = '', description = '' }
) {
  const numericAmount = Number(amount);
  if (!uid) throw new Error('User must be authenticated.');
  if (!fromAccountId || !toAccountId) throw new Error('Both source and destination accounts are required.');
  if (fromAccountId === toAccountId) throw new Error('Source and destination accounts must be different.');
  if (!numericAmount || numericAmount <= 0) throw new Error('Transfer amount must be greater than zero.');

  const fromRef = doc(db, 'users', uid, 'accounts', fromAccountId);
  const toRef = doc(db, 'users', uid, 'accounts', toAccountId);
  const txRef = doc(collection(db, 'users', uid, 'transactions'));

  await runTransaction(db, async (transaction) => {
    const [fromSnap, toSnap] = await Promise.all([
      transaction.get(fromRef),
      transaction.get(toRef),
    ]);

    if (!fromSnap.exists()) {
      throw new Error('Source account not found.');
    }
    if (!toSnap.exists()) {
      throw new Error('Destination account not found.');
    }

    const fromData = fromSnap.data();
    const toData = toSnap.data();
    const currentFromBalance = Number(fromData.balance) || 0;
    const currentToBalance = Number(toData.balance) || 0;

    if (currentFromBalance < numericAmount) {
      throw new Error(`Insufficient balance in ${fromData.name || 'source account'}.`);
    }

    const nextFromBalance = currentFromBalance - numericAmount;
    const nextToBalance = currentToBalance + numericAmount;

    transaction.update(fromRef, { balance: nextFromBalance });
    transaction.update(toRef, { balance: nextToBalance });

    const trimmedDesc = description.trim();
    const resolvedDate = date.trim() || new Date().toISOString();

    transaction.set(txRef, {
      title: `Transfer to ${toData.name}`,
      amount: numericAmount,
      type: 'transfer',
      category: 'Internal Transfer',
      account: fromData.name,
      accountId: fromAccountId,
      fromAccountId,
      toAccountId,
      toAccount: toData.name,
      date: resolvedDate,
      description: trimmedDesc,
      icon: 'transfer',
      occurredAt: new Date().toISOString(),
      createdAt: serverTimestamp(),
    });
  });

  return txRef.id;
}

/**
 * Atomically records an income or expense transaction and updates the account balance via runTransaction.
 */
export async function executeIncomeOrExpenseTransaction(
  uid,
  { title, amount, type, category, accountId, date = '', description = '' }
) {
  const numericAmount = Number(amount);
  if (!uid) throw new Error('User must be authenticated.');
  if (!accountId) throw new Error('Please select an account.');
  if (!title?.trim()) throw new Error('Please enter a transaction title.');
  if (!numericAmount || numericAmount <= 0) throw new Error('Amount must be greater than zero.');

  const isIncome = type === 'income';
  const accountRef = doc(db, 'users', uid, 'accounts', accountId);
  const txRef = doc(collection(db, 'users', uid, 'transactions'));

  await runTransaction(db, async (transaction) => {
    const accountSnap = await transaction.get(accountRef);
    if (!accountSnap.exists()) {
      throw new Error('Selected account not found.');
    }

    const accountData = accountSnap.data();
    const currentBalance = Number(accountData.balance) || 0;

    if (!isIncome && currentBalance < numericAmount) {
      throw new Error(`Insufficient balance in ${accountData.name || 'selected account'}.`);
    }

    const nextBalance = isIncome
      ? currentBalance + numericAmount
      : currentBalance - numericAmount;

    transaction.update(accountRef, { balance: nextBalance });
    transaction.set(txRef, {
      title: title.trim(),
      amount: numericAmount,
      type: isIncome ? 'income' : 'expense',
      category: category || (isIncome ? 'Income' : 'Expense'),
      account: accountData.name,
      accountId,
      date: date.trim() || new Date().toISOString(),
      description: description.trim(),
      icon: isIncome ? 'briefcase' : 'receipt',
      occurredAt: new Date().toISOString(),
      createdAt: serverTimestamp(),
    });
  });

  return txRef.id;
}

/**
 * Adds a new account under users/{uid}/accounts.
 */
export async function addUserAccount(uid, { name, accountType, balance }) {
  const accountsRef = collection(db, 'users', uid, 'accounts');
  const docRef = await addDoc(accountsRef, {
    name,
    accountType,
    type: accountType,
    balance: Number(balance) || 0,
    icon: getIconForAccountType(accountType),
    createdAt: serverTimestamp(),
  });
  return docRef.id;
}

/**
 * Persists a newly added task under users/{uid}/tasks.
 */
export async function addUserTask(uid, task) {
  const tasksRef = collection(db, 'users', uid, 'tasks');
  const docRef = await addDoc(tasksRef, {
    title: task.title,
    description: task.description || '',
    dueDate: task.dueDate || '',
    dueTime: task.dueTime || '',
    priority: task.priority || 'Medium',
    isCompleted: false,
    completed: false,
    status: 'pending',
    completedAt: null,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return docRef.id;
}

/**
 * Updates completion state of a task under users/{uid}/tasks/{taskId}.
 */
export async function updateUserTaskCompleted(uid, taskId, completed) {
  const taskRef = doc(db, 'users', uid, 'tasks', taskId);
  await updateDoc(taskRef, {
    isCompleted: completed,
    completed,
    status: completed ? 'completed' : 'pending',
    completedAt: completed ? serverTimestamp() : null,
    updatedAt: serverTimestamp(),
  });
}

/**
 * Updates editable fields or reopens a task under users/{uid}/tasks/{taskId}.
 */
export async function updateUserTask(uid, taskId, updates) {
  const taskRef = doc(db, 'users', uid, 'tasks', taskId);
  const payload = {
    ...updates,
    updatedAt: serverTimestamp(),
  };
  if (typeof updates.isCompleted === 'boolean') {
    payload.completed = updates.isCompleted;
  }
  await updateDoc(taskRef, payload);
}

/**
 * Deletes a task document under users/{uid}/tasks/{taskId}.
 */
export async function deleteUserTask(uid, taskId) {
  const taskRef = doc(db, 'users', uid, 'tasks', taskId);
  await deleteDoc(taskRef);
}

/**
 * Batch-updates expired status in Firestore for incomplete tasks past their due date/time.
 */
export async function syncExpiredTaskStatuses(uid, expiredTaskIds = []) {
  if (!uid || expiredTaskIds.length === 0) return;
  const batch = writeBatch(db);
  expiredTaskIds.forEach((taskId) => {
    const taskRef = doc(db, 'users', uid, 'tasks', taskId);
    batch.update(taskRef, {
      status: 'expired',
      updatedAt: serverTimestamp(),
    });
  });
  await batch.commit();
}

/**
 * Updates an account balance under users/{uid}/accounts/{accountId}.
 */
export async function updateUserAccountBalance(uid, accountId, balance) {
  const accountRef = doc(db, 'users', uid, 'accounts', accountId);
  await updateDoc(accountRef, { balance: Number(balance) || 0 });
}

// ---------------------------------------------------------------------------
// Analytics Subcollections: budgets, savingsGoals, savingsChallenges
// ---------------------------------------------------------------------------

export function subscribeToAnalyticsExtras(
  uid,
  { onBudgets, onGoals, onChallenges, onError }
) {
  const budgetsQuery = query(
    collection(db, 'users', uid, 'budgets'),
    orderBy('updatedAt', 'desc')
  );
  const goalsQuery = query(
    collection(db, 'users', uid, 'savingsGoals'),
    orderBy('createdAt', 'desc')
  );
  const challengesQuery = query(
    collection(db, 'users', uid, 'savingsChallenges'),
    orderBy('createdAt', 'desc')
  );

  const unsubBudgets = onSnapshot(
    budgetsQuery,
    (snap) => {
      onBudgets?.(
        snap.docs.map((d) => ({
          id: d.id,
          category: d.data().category || 'Other',
          limit: Number(d.data().limit) || 0,
        }))
      );
    },
    (err) => onError?.(err)
  );

  const unsubGoals = onSnapshot(
    goalsQuery,
    (snap) => {
      onGoals?.(
        snap.docs.map((d) => ({
          id: d.id,
          name: d.data().name || '',
          targetAmount: Number(d.data().targetAmount) || 0,
          currentAmount: Number(d.data().currentAmount) || 0,
          targetDate: d.data().targetDate || '',
          description: d.data().description || '',
        }))
      );
    },
    (err) => onError?.(err)
  );

  const unsubChallenges = onSnapshot(
    challengesQuery,
    (snap) => {
      onChallenges?.(
        snap.docs.map((d) => ({
          id: d.id,
          title: d.data().title || 'No-Spend Challenge',
          durationDays: Number(d.data().durationDays) || 7,
          startDate: d.data().startDate || '',
          endDate: d.data().endDate || '',
          status: d.data().status || 'active',
          avoidedCount: Number(d.data().avoidedCount) || 0,
        }))
      );
    },
    (err) => onError?.(err)
  );

  return () => {
    unsubBudgets();
    unsubGoals();
    unsubChallenges();
  };
}

export async function saveCategoryBudget(uid, { category, limit: limitAmount }) {
  const safeId = category.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  const budgetRef = doc(db, 'users', uid, 'budgets', safeId);
  await setDoc(
    budgetRef,
    {
      category,
      limit: Number(limitAmount) || 0,
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );
  return safeId;
}

export async function deleteCategoryBudget(uid, budgetId) {
  await deleteDoc(doc(db, 'users', uid, 'budgets', budgetId));
}

export async function addSavingsGoal(
  uid,
  { name, targetAmount, currentAmount = 0, targetDate = '', description = '' }
) {
  const goalsRef = collection(db, 'users', uid, 'savingsGoals');
  const docRef = await addDoc(goalsRef, {
    name: name.trim(),
    targetAmount: Number(targetAmount) || 0,
    currentAmount: Number(currentAmount) || 0,
    targetDate: targetDate.trim(),
    description: description.trim(),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return docRef.id;
}

export async function updateSavingsGoalAmount(uid, goalId, currentAmount) {
  const goalRef = doc(db, 'users', uid, 'savingsGoals', goalId);
  await updateDoc(goalRef, {
    currentAmount: Number(currentAmount) || 0,
    updatedAt: serverTimestamp(),
  });
}

export async function deleteSavingsGoal(uid, goalId) {
  await deleteDoc(doc(db, 'users', uid, 'savingsGoals', goalId));
}

export async function startNoSpendChallenge(uid, durationDays) {
  const now = new Date();
  const end = new Date(now.getFullYear(), now.getMonth(), now.getDate() + durationDays);
  const challengesRef = collection(db, 'users', uid, 'savingsChallenges');
  const docRef = await addDoc(challengesRef, {
    title: `${durationDays}-Day No-Spend Challenge`,
    durationDays,
    startDate: now.toISOString(),
    endDate: end.toISOString(),
    status: 'active',
    avoidedCount: 0,
    createdAt: serverTimestamp(),
  });
  return docRef.id;
}

export async function incrementChallengeAvoided(uid, challengeId, currentCount) {
  const ref = doc(db, 'users', uid, 'savingsChallenges', challengeId);
  await updateDoc(ref, {
    avoidedCount: (Number(currentCount) || 0) + 1,
  });
}

export async function endNoSpendChallenge(uid, challengeId) {
  const ref = doc(db, 'users', uid, 'savingsChallenges', challengeId);
  await updateDoc(ref, {
    status: 'completed',
  });
}

// ---------------------------------------------------------------------------
// Undo / Rollback Helpers
// ---------------------------------------------------------------------------

/**
 * Deletes a transaction and atomically restores previous account balance(s).
 */
export async function revertUserTransaction(uid, txId, accountBalanceUpdates = []) {
  if (!uid || !txId) return;
  const txRef = doc(db, 'users', uid, 'transactions', txId);
  await runTransaction(db, async (transaction) => {
    transaction.delete(txRef);
    accountBalanceUpdates.forEach(({ id, balance }) => {
      const accountRef = doc(db, 'users', uid, 'accounts', id);
      transaction.update(accountRef, { balance: Number(balance) || 0 });
    });
  });
}

/**
 * Deletes an account document under users/{uid}/accounts/{accountId}.
 */
export async function deleteUserAccount(uid, accountId) {
  if (!uid || !accountId) return;
  await deleteDoc(doc(db, 'users', uid, 'accounts', accountId));
}

/**
 * Restores a previously closed/deleted account under users/{uid}/accounts/{accountId}.
 */
export async function restoreUserAccount(uid, accountId, accountData) {
  if (!uid || !accountId || !accountData) return;
  const accountRef = doc(db, 'users', uid, 'accounts', accountId);
  await setDoc(accountRef, {
    name: accountData.name || 'Account',
    accountType: accountData.accountType || accountData.type || 'Savings',
    type: accountData.accountType || accountData.type || 'Savings',
    balance: Number(accountData.balance) || 0,
    icon: accountData.icon || getIconForAccountType(accountData.accountType),
    createdAt: serverTimestamp(),
  });
}

/**
 * Restores a previously deleted task under users/{uid}/tasks/{taskId}.
 */
export async function restoreUserTask(uid, taskId, taskData) {
  if (!uid || !taskId || !taskData) return;
  const taskRef = doc(db, 'users', uid, 'tasks', taskId);
  await setDoc(taskRef, {
    title: taskData.title || '',
    description: taskData.description || '',
    dueDate: taskData.dueDate || '',
    dueTime: taskData.dueTime || '',
    priority: taskData.priority || 'Medium',
    isCompleted: Boolean(taskData.isCompleted),
    completed: Boolean(taskData.isCompleted),
    status: taskData.status || (taskData.isCompleted ? 'completed' : 'pending'),
    completedAt: taskData.completedAt || null,
    createdAt: taskData.createdAt || serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
}
