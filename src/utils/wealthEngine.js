/**
 * Pure calculation engine for Investments, SIPs, Debts, Receivables, and Net Worth.
 * Avoids double-counting investments, borrowed money, or lending as consumption/income.
 */

import { formatINR } from '@/utils/formatters';

export const INVESTMENT_TYPES = [
  'Individual Stocks',
  'Mutual Funds',
  'SIP',
  'ETFs',
  'Gold Investments',
  'Fixed Deposits',
  'Other Investments',
];

export const DEBT_TYPES = [
  'Personal Loan',
  'Bank Loan',
  'Credit Card Outstanding',
  'Friends or Family',
  'Other Debt',
];

export function computeInvestmentSummary(investments = [], sipPlans = []) {
  let totalInvested = 0;
  let currentValue = 0;
  const allocationMap = new Map();

  investments.forEach((inv) => {
    const invested = Number(inv.investedAmount) || 0;
    const units = Number(inv.units) || 0;
    const price = Number(inv.currentPrice ?? inv.purchasePrice) || 0;
    const value = units > 0 && price > 0 ? units * price : invested;

    totalInvested += invested;
    currentValue += value;

    const key = inv.investmentType || 'Other Investments';
    allocationMap.set(key, (allocationMap.get(key) || 0) + value);
  });

  let monthlySipCommitment = 0;
  sipPlans.forEach((sip) => {
    const invested = Number(sip.totalInvested) || 0;
    const units = Number(sip.totalUnits) || 0;
    const nav = Number(sip.currentNav) || 0;
    const value = units > 0 && nav > 0 ? units * nav : invested;

    totalInvested += invested;
    currentValue += value;

    if (sip.status === 'active') {
      monthlySipCommitment += Number(sip.monthlyAmount) || 0;
    }

    if (value > 0) {
      allocationMap.set('SIP / Mutual Funds', (allocationMap.get('SIP / Mutual Funds') || 0) + value);
    }
  });

  const unrealizedPL = currentValue - totalInvested;
  const returnPct =
    totalInvested > 0 ? Math.round(((unrealizedPL / totalInvested) * 100) * 10) / 10 : 0;

  const allocation = Array.from(allocationMap.entries())
    .map(([label, value]) => ({
      label,
      value,
      percentage: currentValue > 0 ? Math.round(((value / currentValue) * 100) * 10) / 10 : 0,
    }))
    .sort((a, b) => b.value - a.value);

  return {
    totalInvested,
    currentValue,
    unrealizedPL,
    returnPct,
    monthlySipCommitment,
    allocation,
  };
}

export function getDebtRemaining(debt) {
  const principal = Number(debt?.totalAmount) || 0;
  const principalRepaid = Number(debt?.principalRepaid) || 0;
  return Math.max(0, Math.round((principal - principalRepaid) * 100) / 100);
}

export function getLendingRemaining(lend) {
  return Math.max(0, (Number(lend?.amountLent) || 0) - (Number(lend?.amountReceived) || 0));
}

export function isDateOverdue(dateStr, now = new Date()) {
  if (!dateStr) return false;
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return false;
  const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  return d.getTime() < startToday;
}

export function computeDebtAndLendingSummary(debts = [], lending = []) {
  const totalLiabilities = debts.reduce((sum, d) => sum + getDebtRemaining(d), 0);
  const totalInterestPaid = debts.reduce((sum, d) => sum + (Number(d.interestPaidTotal) || 0), 0);
  const overdueDebts = debts.filter((d) => getDebtRemaining(d) > 0 && isDateOverdue(d.dueDate));

  const totalReceivables = lending.reduce((sum, l) => sum + getLendingRemaining(l), 0);
  const overdueReceivables = lending.filter(
    (l) => getLendingRemaining(l) > 0 && isDateOverdue(l.expectedReturnDate)
  );

  return {
    totalLiabilities,
    totalInterestPaid,
    overdueDebtsCount: overdueDebts.length,
    totalReceivables,
    overdueReceivablesCount: overdueReceivables.length,
  };
}

export function computeNetWorth({ accounts = [], investments = [], sipPlans = [], debts = [], lending = [] }) {
  const cashAndBanks = accounts.reduce((sum, acc) => sum + (Number(acc.balance) || 0), 0);
  const invSummary = computeInvestmentSummary(investments, sipPlans);
  const debtSummary = computeDebtAndLendingSummary(debts, lending);

  const totalInvestments = invSummary.currentValue;
  const totalReceivables = debtSummary.totalReceivables;
  const totalAssets = cashAndBanks + totalInvestments + totalReceivables;
  const totalLiabilities = debtSummary.totalLiabilities;
  const netWorth = totalAssets - totalLiabilities;
  const debtToAssetRatio =
    totalAssets > 0 ? Math.round(((totalLiabilities / totalAssets) * 100) * 10) / 10 : 0;

  return {
    cashAndBanks,
    totalInvestments,
    totalReceivables,
    totalAssets,
    totalLiabilities,
    netWorth,
    debtToAssetRatio,
    invSummary,
    debtSummary,
  };
}

export function generateWealthInsights(netWorthData) {
  const insights = [];
  const { invSummary, debtSummary, totalAssets, totalLiabilities, netWorth, debtToAssetRatio } =
    netWorthData;

  if (invSummary.totalInvested > 0) {
    const top = invSummary.allocation[0];
    if (top) {
      insights.push(
        `Highest allocation: ${top.label} accounts for ${top.percentage}% of your portfolio (${formatINR(top.value)}).`
      );
    }
    insights.push(
      `Total invested is ${formatINR(invSummary.totalInvested)} with current value ${formatINR(invSummary.currentValue)} (${invSummary.unrealizedPL >= 0 ? '+' : ''}${invSummary.returnPct}% unrealized).`
    );
  } else {
    insights.push('Add your first stock, mutual fund, or SIP to track portfolio performance.');
  }

  if (debtSummary.totalLiabilities > 0) {
    insights.push(
      `You have ${formatINR(debtSummary.totalLiabilities)} in outstanding debt (${debtToAssetRatio}% debt-to-asset ratio).`
    );
  }

  if (debtSummary.totalReceivables > 0) {
    insights.push(
      `${formatINR(debtSummary.totalReceivables)} is currently lent out as receivables and excluded from income.`
    );
  }

  if (totalAssets > 0 || totalLiabilities > 0) {
    insights.push(
      netWorth >= totalLiabilities
        ? `Your total assets (${formatINR(totalAssets)}) exceed liabilities (${formatINR(totalLiabilities)}). Keep monitoring net worth monthly.`
        : `Your liabilities (${formatINR(totalLiabilities)}) exceed assets (${formatINR(totalAssets)}). Prioritize principal repayments.`
    );
  }

  return insights;
}
