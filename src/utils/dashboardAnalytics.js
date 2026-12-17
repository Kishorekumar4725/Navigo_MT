/**
 * Live aggregation helpers computing Dashboard totals and 6-month expense series
 * directly from Firestore transactions without static dummy values.
 */

const MONTH_NAMES = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

function getMonthKey(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

export function resolveTransactionDate(tx) {
  if (tx?.createdAt && typeof tx.createdAt.toDate === 'function') {
    return tx.createdAt.toDate();
  }
  if (tx?.createdAt instanceof Date) {
    return tx.createdAt;
  }
  if (tx?.occurredAt) {
    const parsed = new Date(tx.occurredAt);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed;
    }
  }
  return new Date();
}

/**
 * Builds the last `monthCount` calendar months and sums live `expense` transactions per month.
 */
export function buildMonthlyExpenseSeries(transactions = [], monthCount = 6, now = new Date()) {
  const buckets = [];
  const bucketMap = new Map();

  for (let offset = monthCount - 1; offset >= 0; offset -= 1) {
    const d = new Date(now.getFullYear(), now.getMonth() - offset, 1);
    const id = getMonthKey(d);
    const entry = {
      id,
      month: MONTH_NAMES[d.getMonth()],
      amount: 0,
    };
    buckets.push(entry);
    bucketMap.set(id, entry);
  }

  transactions.forEach((tx) => {
    if (tx?.type !== 'expense') return;
    const txDate = resolveTransactionDate(tx);
    const key = getMonthKey(txDate);
    const target = bucketMap.get(key);
    if (target) {
      target.amount += Number(tx.amount) || 0;
    }
  });

  return buckets;
}

/**
 * Computes total live income and live expenses from transactions.
 */
export function computeIncomeAndExpenseTotals(transactions = []) {
  return transactions.reduce(
    (acc, tx) => {
      const amount = Number(tx?.amount) || 0;
      if (tx?.type === 'income') {
        acc.totalIncome += amount;
      } else if (tx?.type === 'expense') {
        acc.totalExpense += amount;
      }
      return acc;
    },
    { totalIncome: 0, totalExpense: 0 }
  );
}
