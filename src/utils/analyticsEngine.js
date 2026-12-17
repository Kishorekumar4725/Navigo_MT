/**
 * Pure financial analytics, spending pattern detection, and rule-based
 * Personal Savings Advisor engine for Navigo_MT.
 *
 * Financial Rules:
 * - Income (`type === 'income'`) increases income.
 * - Expense (`type === 'expense'`) increases expenses.
 * - Internal transfers (`type === 'transfer'`) are NEVER counted as income, expense, or savings.
 * - Savings = Income - Expenses; Savings Rate = Income > 0 ? (Savings / Income) * 100 : 0.
 * - Uses transaction `date` (then `occurredAt`, then `createdAt`) for historical bucketing.
 */

import { formatINR } from '@/utils/formatters';

export const EXPENSE_CATEGORIES = [
  'Food',
  'Transportation',
  'Shopping',
  'Entertainment',
  'Education',
  'Bills and Utilities',
  'Healthcare',
  'Travel',
  'Other',
];

export const CATEGORY_COLORS = {
  Food: '#16A34A',
  Transportation: '#0D9488',
  Shopping: '#22C55E',
  Entertainment: '#10B981',
  Education: '#059669',
  'Bills and Utilities': '#15803D',
  Healthcare: '#34D399',
  Travel: '#047857',
  Other: '#64748B',
};

const CATEGORY_ALIAS_MAP = {
  food: 'Food',
  dining: 'Food',
  groceries: 'Food',
  grocery: 'Food',
  restaurant: 'Food',
  coffee: 'Food',
  transport: 'Transportation',
  transportation: 'Transportation',
  commute: 'Transportation',
  fuel: 'Transportation',
  auto: 'Transportation',
  metro: 'Transportation',
  shopping: 'Shopping',
  entertainment: 'Entertainment',
  movies: 'Entertainment',
  education: 'Education',
  bills: 'Bills and Utilities',
  utilities: 'Bills and Utilities',
  'bills and utilities': 'Bills and Utilities',
  electricity: 'Bills and Utilities',
  internet: 'Bills and Utilities',
  recharge: 'Bills and Utilities',
  healthcare: 'Healthcare',
  health: 'Healthcare',
  medical: 'Healthcare',
  travel: 'Travel',
};

const ESSENTIAL_CATEGORIES = new Set([
  'Food',
  'Transportation',
  'Bills and Utilities',
  'Healthcare',
  'Education',
]);

const MONTHS_MAP = {
  jan: 0,
  feb: 1,
  mar: 2,
  apr: 3,
  may: 4,
  jun: 5,
  jul: 6,
  aug: 7,
  sep: 8,
  oct: 9,
  nov: 10,
  dec: 11,
};

const MONTH_SHORT = [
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

export function normalizeExpenseCategory(rawCategory) {
  if (!rawCategory || typeof rawCategory !== 'string') return 'Other';
  const key = rawCategory.trim().toLowerCase();
  if (CATEGORY_ALIAS_MAP[key]) return CATEGORY_ALIAS_MAP[key];
  const exact = EXPENSE_CATEGORIES.find((c) => c.toLowerCase() === key);
  return exact || 'Other';
}

export function parseDateInput(dateStr) {
  if (!dateStr || typeof dateStr !== 'string') return null;
  const trimmed = dateStr.trim();
  if (!trimmed) return null;

  const isoMatch = trimmed.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (isoMatch) {
    const d = new Date(Number(isoMatch[1]), Number(isoMatch[2]) - 1, Number(isoMatch[3]));
    return Number.isNaN(d.getTime()) ? null : d;
  }

  const dmyMatch = trimmed.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
  if (dmyMatch) {
    const d = new Date(Number(dmyMatch[3]), Number(dmyMatch[2]) - 1, Number(dmyMatch[1]));
    return Number.isNaN(d.getTime()) ? null : d;
  }

  const textMonthMatch = trimmed.match(/^(\d{1,2})\s+([A-Za-z]{3,})(?:\s+(\d{4}))?$/);
  if (textMonthMatch) {
    const day = Number(textMonthMatch[1]);
    const monthKey = textMonthMatch[2].slice(0, 3).toLowerCase();
    const year = textMonthMatch[3] ? Number(textMonthMatch[3]) : new Date().getFullYear();
    if (monthKey in MONTHS_MAP) {
      return new Date(year, MONTHS_MAP[monthKey], day);
    }
  }

  const parsed = new Date(trimmed);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

/**
 * Resolves the authoritative transaction Date using `tx.date` first,
 * falling back to `tx.occurredAt` and `tx.createdAt`.
 */
export function parseTransactionDate(tx) {
  if (tx?.date) {
    const parsed = parseDateInput(String(tx.date));
    if (parsed) return parsed;
  }
  if (tx?.occurredAt) {
    const d = new Date(tx.occurredAt);
    if (!Number.isNaN(d.getTime())) return d;
  }
  if (tx?.createdAt && typeof tx.createdAt.toDate === 'function') {
    return tx.createdAt.toDate();
  }
  if (tx?.createdAt instanceof Date) {
    return tx.createdAt;
  }
  return new Date();
}

function startOfDay(d) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0, 0);
}

function endOfDay(d) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999);
}

/**
 * Returns the selected date range [start, end] and an equivalent prior period [prevStart, prevEnd].
 */
export function getDateRangeForFilter(filterKey, customStartStr, customEndStr, now = new Date()) {
  const todayEnd = endOfDay(now);
  let start;
  let end = todayEnd;

  switch (filterKey) {
    case 'weekly': {
      start = startOfDay(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6));
      break;
    }
    case 'monthly': {
      start = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
      break;
    }
    case '3months': {
      start = new Date(now.getFullYear(), now.getMonth() - 2, 1, 0, 0, 0, 0);
      break;
    }
    case '6months': {
      start = new Date(now.getFullYear(), now.getMonth() - 5, 1, 0, 0, 0, 0);
      break;
    }
    case 'yearly': {
      start = new Date(now.getFullYear(), 0, 1, 0, 0, 0, 0);
      break;
    }
    case 'custom': {
      const parsedStart = parseDateInput(customStartStr);
      const parsedEnd = parseDateInput(customEndStr);
      start = parsedStart
        ? startOfDay(parsedStart)
        : new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
      end = parsedEnd ? endOfDay(parsedEnd) : todayEnd;
      if (end.getTime() < start.getTime()) {
        end = endOfDay(start);
      }
      break;
    }
    default: {
      start = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
    }
  }

  const durationMs = Math.max(24 * 60 * 60 * 1000, end.getTime() - start.getTime() + 1);
  const prevEnd = new Date(start.getTime() - 1);
  const prevStart = startOfDay(new Date(prevEnd.getTime() - durationMs + 1));

  return { start, end, prevStart, prevEnd };
}

export function filterTransactionsByRange(transactions = [], start, end) {
  const startMs = start.getTime();
  const endMs = end.getTime();
  return transactions.filter((tx) => {
    const dt = parseTransactionDate(tx).getTime();
    return dt >= startMs && dt <= endMs;
  });
}

/**
 * Computes period summary metrics strictly excluding internal transfers.
 */
export function computePeriodSummary(periodTransactions = [], accounts = []) {
  let totalIncome = 0;
  let totalExpenses = 0;
  let transferVolume = 0;

  periodTransactions.forEach((tx) => {
    const amount = Number(tx?.amount) || 0;
    if (tx?.type === 'income') {
      totalIncome += amount;
    } else if (tx?.type === 'expense') {
      totalExpenses += amount;
    } else if (tx?.type === 'transfer') {
      transferVolume += amount;
    }
  });

  const remainingBalance = accounts.reduce(
    (sum, acc) => sum + (Number(acc?.balance) || 0),
    0
  );
  const savingsAmount = totalIncome - totalExpenses;
  const savingsRate =
    totalIncome > 0 ? Math.round(((savingsAmount / totalIncome) * 100) * 10) / 10 : 0;
  const expenseToIncomeRatio =
    totalIncome > 0 ? Math.round(((totalExpenses / totalIncome) * 100) * 10) / 10 : 0;

  return {
    totalIncome,
    totalExpenses,
    remainingBalance,
    savingsAmount,
    savingsRate,
    expenseToIncomeRatio,
    transferVolume,
  };
}

/**
 * Builds Weekly, Monthly, or Yearly Income vs Expense vs Savings series + trend percentages.
 */
export function buildIncomeExpenseSeries(transactions = [], viewMode = 'monthly', now = new Date()) {
  const buckets = [];
  const bucketMap = new Map();

  if (viewMode === 'weekly') {
    for (let i = 5; i >= 0; i -= 1) {
      const weekEnd = endOfDay(
        new Date(now.getFullYear(), now.getMonth(), now.getDate() - i * 7)
      );
      const weekStart = startOfDay(
        new Date(weekEnd.getFullYear(), weekEnd.getMonth(), weekEnd.getDate() - 6)
      );
      const id = `w-${i}`;
      const label = `${weekStart.getDate()} ${MONTH_SHORT[weekStart.getMonth()]}`;
      buckets.push({ id, label, startMs: weekStart.getTime(), endMs: weekEnd.getTime(), income: 0, expense: 0, savings: 0 });
    }
  } else if (viewMode === 'yearly') {
    for (let i = 3; i >= 0; i -= 1) {
      const yr = now.getFullYear() - i;
      const start = new Date(yr, 0, 1, 0, 0, 0, 0).getTime();
      const end = new Date(yr, 11, 31, 23, 59, 59, 999).getTime();
      const entry = { id: `y-${yr}`, label: String(yr), startMs: start, endMs: end, income: 0, expense: 0, savings: 0 };
      buckets.push(entry);
      bucketMap.set(String(yr), entry);
    }
  } else {
    for (let i = 5; i >= 0; i -= 1) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const start = new Date(d.getFullYear(), d.getMonth(), 1, 0, 0, 0, 0).getTime();
      const end = new Date(d.getFullYear(), d.getMonth() + 1, 0, 23, 59, 59, 999).getTime();
      const key = `${d.getFullYear()}-${d.getMonth()}`;
      const entry = { id: key, label: MONTH_SHORT[d.getMonth()], startMs: start, endMs: end, income: 0, expense: 0, savings: 0 };
      buckets.push(entry);
      bucketMap.set(key, entry);
    }
  }

  transactions.forEach((tx) => {
    if (tx?.type !== 'income' && tx?.type !== 'expense') return;
    const dtMs = parseTransactionDate(tx).getTime();
    const amt = Number(tx.amount) || 0;

    for (let i = 0; i < buckets.length; i += 1) {
      if (dtMs >= buckets[i].startMs && dtMs <= buckets[i].endMs) {
        if (tx.type === 'income') buckets[i].income += amt;
        else buckets[i].expense += amt;
        break;
      }
    }
  });

  buckets.forEach((b) => {
    b.savings = b.income - b.expense;
  });

  const latest = buckets[buckets.length - 1] || { income: 0, expense: 0, savings: 0 };
  const prev = buckets[buckets.length - 2] || { income: 0, expense: 0, savings: 0 };

  const calcChange = (curr, previous) => {
    if (previous <= 0) return null;
    return Math.round((((curr - previous) / previous) * 100) * 10) / 10;
  };

  return {
    series: buckets,
    incomeChangePct: calcChange(latest.income, prev.income),
    expenseChangePct: calcChange(latest.expense, prev.expense),
    latestLabel: latest.label,
    prevLabel: prev.label,
  };
}

/**
 * Aggregates expense transactions by category with comparison to the equivalent previous period.
 */
export function analyzeExpenseCategories(currentTransactions = [], prevTransactions = []) {
  const currentMap = new Map();
  const prevMap = new Map();
  let totalExpenses = 0;

  currentTransactions.forEach((tx) => {
    if (tx?.type !== 'expense') return;
    const cat = normalizeExpenseCategory(tx.category);
    const amt = Number(tx.amount) || 0;
    totalExpenses += amt;

    if (!currentMap.has(cat)) {
      currentMap.set(cat, { amount: 0, count: 0, transactions: [] });
    }
    const entry = currentMap.get(cat);
    entry.amount += amt;
    entry.count += 1;
    entry.transactions.push(tx);
  });

  prevTransactions.forEach((tx) => {
    if (tx?.type !== 'expense') return;
    const cat = normalizeExpenseCategory(tx.category);
    const amt = Number(tx.amount) || 0;
    prevMap.set(cat, (prevMap.get(cat) || 0) + amt);
  });

  const categories = Array.from(currentMap.entries())
    .map(([category, info]) => {
      const prevAmount = prevMap.get(category) || 0;
      const changePercent =
        prevAmount > 0
          ? Math.round((((info.amount - prevAmount) / prevAmount) * 100) * 10) / 10
          : null;
      return {
        category,
        totalAmount: info.amount,
        count: info.count,
        average: info.count > 0 ? info.amount / info.count : 0,
        percentage:
          totalExpenses > 0
            ? Math.round(((info.amount / totalExpenses) * 100) * 10) / 10
            : 0,
        recentTransactions: info.transactions.slice(0, 5),
        prevAmount,
        changePercent,
        color: CATEGORY_COLORS[category] || CATEGORY_COLORS.Other,
      };
    })
    .sort((a, b) => b.totalAmount - a.totalAmount);

  return { totalExpenses, categories };
}

/**
 * Detects factual spending patterns directly from user's historical transactions.
 */
export function detectSpendingPatterns(currentTransactions = [], prevTransactions = [], totalIncome = 0) {
  const expenses = currentTransactions.filter((tx) => tx?.type === 'expense');
  if (expenses.length === 0) {
    return [];
  }

  const patterns = [];
  const { totalExpenses, categories } = analyzeExpenseCategories(currentTransactions, prevTransactions);

  if (categories.length > 0) {
    const top = categories[0];
    patterns.push({
      id: 'top-category',
      type: 'info',
      text: `${top.category} is your highest expense category at ${formatINR(top.totalAmount)} (${top.percentage}% of total expenses).`,
    });

    if (totalIncome > 0 && top.totalAmount / totalIncome >= 0.25) {
      const incomeShare = Math.round((top.totalAmount / totalIncome) * 100);
      patterns.push({
        id: 'high-income-share',
        type: 'warning',
        text: `${top.category} consumes ${incomeShare}% of your income in this period.`,
      });
    }
  }

  // Category spikes compared to previous equivalent period
  categories.forEach((cat) => {
    if (cat.changePercent !== null && cat.changePercent >= 15 && cat.totalAmount >= 500) {
      patterns.push({
        id: `spike-${cat.category}`,
        type: 'warning',
        text: `${cat.category} spending increased by ${cat.changePercent}% compared with the previous period (${formatINR(cat.prevAmount)} → ${formatINR(cat.totalAmount)}).`,
      });
    }
  });

  // Frequent small purchases (<= ₹500)
  const smallPurchases = expenses.filter((tx) => (Number(tx.amount) || 0) <= 500);
  if (smallPurchases.length >= 4) {
    const smallTotal = smallPurchases.reduce((sum, tx) => sum + (Number(tx.amount) || 0), 0);
    patterns.push({
      id: 'small-purchases',
      type: 'info',
      text: `You made ${smallPurchases.length} small purchases (≤ ₹500) totaling ${formatINR(smallTotal)}.`,
    });
  }

  // Weekend vs weekday spending check
  if (expenses.length >= 4) {
    let weekendTotal = 0;
    let weekendCount = 0;
    let weekdayTotal = 0;
    let weekdayCount = 0;

    expenses.forEach((tx) => {
      const day = parseTransactionDate(tx).getDay();
      const amt = Number(tx.amount) || 0;
      if (day === 0 || day === 6) {
        weekendTotal += amt;
        weekendCount += 1;
      } else {
        weekdayTotal += amt;
        weekdayCount += 1;
      }
    });

    const weekendAvg = weekendCount > 0 ? weekendTotal / weekendCount : 0;
    const weekdayAvg = weekdayCount > 0 ? weekdayTotal / weekdayCount : 0;
    if (weekendCount >= 2 && weekdayCount >= 2 && weekendAvg > weekdayAvg * 1.25 && totalExpenses > 0) {
      const weekendPct = Math.round((weekendTotal / totalExpenses) * 100);
      patterns.push({
        id: 'weekend-spend',
        type: 'info',
        text: `Weekend spending accounts for ${weekendPct}% of your expenses (${formatINR(weekendTotal)} across ${weekendCount} transactions).`,
      });
    }
  }

  return patterns;
}

/**
 * Rule-based Personal Savings Advisor grounded strictly in actual transactions.
 */
export function generatePersonalSavingsAdvice(summary, categoryAnalysis, patterns, currentTransactions = []) {
  const expenses = currentTransactions.filter((tx) => tx?.type === 'expense');

  if (expenses.length < 2 || summary.totalExpenses <= 0) {
    return {
      hasEnoughData: false,
      message:
        'Not enough transaction history yet. Record at least 2 expense transactions in this period to unlock personalized, data-backed savings recommendations.',
      recommendations: [],
    };
  }

  const recommendations = [];
  const { categories } = categoryAnalysis;

  // 1. Top discretionary or overall category reduction
  const topDiscretionary =
    categories.find((c) => !ESSENTIAL_CATEGORIES.has(c.category)) || categories[0];

  if (topDiscretionary && topDiscretionary.totalAmount >= 500) {
    const reductionPct = ESSENTIAL_CATEGORIES.has(topDiscretionary.category) ? 10 : 15;
    const estSavings = Math.round((topDiscretionary.totalAmount * reductionPct) / 100);
    recommendations.push({
      id: `adv-reduce-${topDiscretionary.category}`,
      title: `Trim ${topDiscretionary.category} Spending by ${reductionPct}%`,
      problem: `High spend in ${topDiscretionary.category}`,
      supportingData: `You spent ${formatINR(topDiscretionary.totalAmount)} across ${topDiscretionary.count} ${topDiscretionary.category} transactions (${topDiscretionary.percentage}% of expenses).`,
      whyItMatters: `Reducing your largest discretionary outflow frees up recurring cash flow without affecting essentials.`,
      action: `Set a ${topDiscretionary.category} cap of ${formatINR(topDiscretionary.totalAmount - estSavings)} for the next period.`,
      estimatedMonthlySavings: estSavings,
      difficulty: reductionPct <= 10 ? 'Easy' : 'Medium',
    });
  }

  // 2. Category spike alert
  const spikedCategory = categories.find(
    (c) => c.changePercent !== null && c.changePercent >= 20 && c.totalAmount >= 500
  );
  if (spikedCategory) {
    const estSavings = Math.max(0, Math.round(spikedCategory.totalAmount - spikedCategory.prevAmount));
    recommendations.push({
      id: `adv-spike-${spikedCategory.category}`,
      title: `Curb ${spikedCategory.category} Increase`,
      problem: `${spikedCategory.category} expenses jumped ${spikedCategory.changePercent}%`,
      supportingData: `Spent ${formatINR(spikedCategory.totalAmount)} vs ${formatINR(spikedCategory.prevAmount)} in the previous period.`,
      whyItMatters: `Sudden category spikes quietly erode monthly savings if left unchecked.`,
      action: `Apply the 24-hour rule before non-essential ${spikedCategory.category} purchases and set a category budget.`,
      estimatedMonthlySavings: estSavings,
      difficulty: 'Medium',
    });
  }

  // 3. Frequent small purchases
  const smallPurchases = expenses.filter((tx) => (Number(tx.amount) || 0) <= 500);
  if (smallPurchases.length >= 4) {
    const smallTotal = smallPurchases.reduce((s, tx) => s + (Number(tx.amount) || 0), 0);
    const estSavings = Math.round(smallTotal * 0.25);
    recommendations.push({
      id: 'adv-small-purchases',
      title: 'Consolidate Frequent Small Purchases',
      problem: 'Frequent low-ticket impulse spending',
      supportingData: `${smallPurchases.length} transactions ≤ ₹500 totaled ${formatINR(smallTotal)}.`,
      whyItMatters: `Small daily spends add up quickly and often go unnoticed until month-end.`,
      action: `Set a weekly cash/UPI pocket allowance and batch small errands together.`,
      estimatedMonthlySavings: estSavings,
      difficulty: 'Easy',
    });
  }

  // 4. Low savings rate when income exists
  if (summary.totalIncome > 0 && summary.savingsRate < 20) {
    const targetSavings = Math.round(summary.totalIncome * 0.2);
    const gap = Math.max(0, targetSavings - Math.max(0, summary.savingsAmount));
    if (gap > 0) {
      recommendations.push({
        id: 'adv-savings-rate',
        title: 'Boost Savings Rate Toward 20%',
        problem: `Savings rate is ${summary.savingsRate}% (below 20% benchmark)`,
        supportingData: `Income ${formatINR(summary.totalIncome)} minus Expenses ${formatINR(summary.totalExpenses)} leaves ${formatINR(summary.savingsAmount)}.`,
        whyItMatters: `Saving at least 20% builds an emergency cushion and accelerates goal timelines.`,
        action: `Move ${formatINR(Math.min(gap, targetSavings))} into a dedicated savings account right on payday (Pay Yourself First).`,
        estimatedMonthlySavings: gap,
        difficulty: summary.savingsRate < 5 ? 'Hard' : 'Medium',
      });
    }
  }

  // Sort by estimated savings descending
  recommendations.sort((a, b) => b.estimatedMonthlySavings - a.estimatedMonthlySavings);

  return {
    hasEnoughData: recommendations.length > 0,
    message:
      recommendations.length === 0
        ? 'Your spending looks balanced for the recorded transactions. Keep logging expenses for deeper insights.'
        : '',
    recommendations,
  };
}

/**
 * Compares user's actual spending against customizable Needs / Wants / Savings percentages.
 */
export function build503020Comparison(
  totalIncome = 0,
  categories = [],
  customSplit = { needs: 50, wants: 30, savings: 20 }
) {
  let needsSpent = 0;
  let wantsSpent = 0;

  categories.forEach((cat) => {
    if (ESSENTIAL_CATEGORIES.has(cat.category)) {
      needsSpent += cat.totalAmount;
    } else {
      wantsSpent += cat.totalAmount;
    }
  });

  const totalExpenses = needsSpent + wantsSpent;
  const savings = totalIncome - totalExpenses;

  const pctOfIncome = (val) =>
    totalIncome > 0 ? Math.round(((val / totalIncome) * 100) * 10) / 10 : 0;

  return {
    hasIncome: totalIncome > 0,
    needs: {
      actualAmount: needsSpent,
      actualPct: pctOfIncome(needsSpent),
      targetPct: customSplit.needs,
      targetAmount: Math.round((totalIncome * customSplit.needs) / 100),
    },
    wants: {
      actualAmount: wantsSpent,
      actualPct: pctOfIncome(wantsSpent),
      targetPct: customSplit.wants,
      targetAmount: Math.round((totalIncome * customSplit.wants) / 100),
    },
    savings: {
      actualAmount: savings,
      actualPct: pctOfIncome(savings),
      targetPct: customSplit.savings,
      targetAmount: Math.round((totalIncome * customSplit.savings) / 100),
    },
  };
}

/**
 * Generates a personalized monthly savings plan from live income, essential/non-essential split, and advisor reductions.
 */
export function generateMonthlySavingsPlan(summary, categories = [], recommendations = []) {
  let essentialExpenses = 0;
  let nonEssentialExpenses = 0;

  categories.forEach((cat) => {
    if (ESSENTIAL_CATEGORIES.has(cat.category)) essentialExpenses += cat.totalAmount;
    else nonEssentialExpenses += cat.totalAmount;
  });

  const topReduction = recommendations[0]?.estimatedMonthlySavings || 0;
  const fallbackReduction =
    nonEssentialExpenses > 0 ? Math.round(nonEssentialExpenses * 0.15) : 0;
  const recommendedReduction = Math.min(
    summary.totalExpenses,
    topReduction > 0 ? topReduction : fallbackReduction
  );

  const currentSavings = summary.savingsAmount;
  const expectedMonthlySavings = currentSavings + recommendedReduction;
  const suggestedSavingsTarget =
    summary.totalIncome > 0
      ? Math.max(expectedMonthlySavings, Math.round(summary.totalIncome * 0.2))
      : expectedMonthlySavings;

  return {
    monthlyIncome: summary.totalIncome,
    essentialExpenses,
    nonEssentialExpenses,
    currentExpenses: summary.totalExpenses,
    currentSavings,
    recommendedReduction,
    suggestedSavingsTarget,
    expectedMonthlySavings,
  };
}

/**
 * Calculates a transparent 0-100 Financial Health Score from measurable factors.
 * Explicitly NOT a credit score or guarantee of financial stability.
 */
export function computeFinancialHealthScore({
  summary,
  budgets = [],
  categories = [],
  currentTransactions = [],
  savingsGoals = [],
}) {
  const hasTransactions = currentTransactions.some(
    (tx) => tx?.type === 'income' || tx?.type === 'expense'
  );

  if (!hasTransactions) {
    return {
      hasData: false,
      score: 0,
      grade: 'No Data',
      breakdown: [],
      explanation: 'Record income and expense transactions to calculate your Financial Health Score.',
      improvements: ['Log your monthly income and daily expenses in Transactions.'],
      disclaimer:
        'This score reflects your recorded spending & savings habits in Navigo_MT and is not a credit score or financial guarantee.',
    };
  }

  // 1. Savings Rate (0-30 pts): 20%+ gets full 30 pts
  const clampedSavingsRate = Math.max(0, Math.min(summary.savingsRate, 30));
  const savingsScore = summary.totalIncome > 0 ? Math.round((clampedSavingsRate / 20) * 30) : 0;
  const cappedSavingsScore = Math.min(30, savingsScore);

  // 2. Expense-to-Income Ratio (0-25 pts): <= 60% gets full 25 pts, >= 100% gets 0
  let ratioScore = 0;
  if (summary.totalIncome > 0) {
    if (summary.expenseToIncomeRatio <= 60) ratioScore = 25;
    else if (summary.expenseToIncomeRatio >= 100) ratioScore = 0;
    else ratioScore = Math.round(((100 - summary.expenseToIncomeRatio) / 40) * 25);
  }

  // 3. Budget Adherence (0-20 pts)
  let budgetScore = 12; // neutral baseline if no budgets configured
  if (budgets.length > 0) {
    const categorySpendMap = new Map(categories.map((c) => [c.category, c.totalAmount]));
    let withinCount = 0;
    budgets.forEach((b) => {
      const spent = categorySpendMap.get(b.category) || 0;
      if (b.limit > 0 && spent <= b.limit) withinCount += 1;
    });
    budgetScore = Math.round((withinCount / budgets.length) * 20);
  }

  // 4. Spending Consistency (0-15 pts): based on expense dispersion / non-overspending
  const expenseCount = currentTransactions.filter((t) => t.type === 'expense').length;
  const consistencyScore =
    summary.savingsAmount >= 0 ? (expenseCount >= 3 ? 15 : 10) : 5;

  // 5. Savings Goals Progress (0-10 pts)
  let goalsScore = 4; // baseline when no goals created yet
  if (savingsGoals.length > 0) {
    const avgRatio =
      savingsGoals.reduce((sum, g) => {
        const t = Number(g.targetAmount) || 0;
        const c = Number(g.currentAmount) || 0;
        return sum + (t > 0 ? Math.min(c / t, 1) : 0);
      }, 0) / savingsGoals.length;
    goalsScore = Math.max(4, Math.round(avgRatio * 10));
  }

  const totalScore = Math.max(
    0,
    Math.min(100, cappedSavingsScore + ratioScore + budgetScore + consistencyScore + goalsScore)
  );

  const grade =
    totalScore >= 80
      ? 'Strong'
      : totalScore >= 60
        ? 'Healthy'
        : totalScore >= 40
          ? 'Fair'
          : 'Needs Attention';

  const improvements = [];
  if (cappedSavingsScore < 22) {
    improvements.push('Aim to save at least 20% of your monthly income.');
  }
  if (ratioScore < 18) {
    improvements.push('Lower your expense-to-income ratio below 70%.');
  }
  if (budgets.length === 0) {
    improvements.push('Set category budgets below to track spending limits accurately.');
  } else if (budgetScore < 16) {
    improvements.push('Bring over-budget categories back within their monthly limits.');
  }
  if (savingsGoals.length === 0) {
    improvements.push('Create an Emergency Fund or personal savings goal.');
  }

  return {
    hasData: true,
    score: totalScore,
    grade,
    breakdown: [
      { label: 'Savings Rate', score: cappedSavingsScore, max: 30 },
      { label: 'Expense Ratio', score: ratioScore, max: 25 },
      { label: 'Budget Adherence', score: budgetScore, max: 20 },
      { label: 'Consistency', score: consistencyScore, max: 15 },
      { label: 'Goal Progress', score: goalsScore, max: 10 },
    ],
    explanation: `Your score is ${totalScore}/100 (${grade}) based on a ${summary.savingsRate}% savings rate and ${summary.expenseToIncomeRatio}% expense-to-income ratio.`,
    improvements,
    disclaimer:
      'This score reflects your recorded Navigo_MT habits and is not a credit score or financial guarantee.',
  };
}
