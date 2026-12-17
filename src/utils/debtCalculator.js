/**
 * Navigo_MT – Advanced Debt EMI & Repayment Schedule Calculator
 * Supports Reducing Balance, Flat Interest, and Zero-Interest loans.
 */

export function roundINR(val) {
  const num = Number(val);
  if (!Number.isFinite(num)) return 0;
  return Math.round(num * 100) / 100;
}

export function parseISODate(dateStr) {
  if (!dateStr || typeof dateStr !== 'string') return null;
  const trimmed = dateStr.trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (!match) return null;
  const y = Number(match[1]);
  const m = Number(match[2]) - 1;
  const d = Number(match[3]);
  const dt = new Date(y, m, d);
  if (dt.getFullYear() !== y || dt.getMonth() !== m || dt.getDate() !== d) return null;
  return dt;
}

export function formatISODate(date) {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) return '';
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addMonthsISO(startDateStr, months) {
  const base = parseISODate(startDateStr);
  if (!base || !Number.isFinite(months) || months < 0) return '';
  const targetMonth = base.getMonth() + Math.round(months);
  const dt = new Date(base.getFullYear(), targetMonth, base.getDate());
  // Clamp month-end overflow (e.g., Jan 31 + 1 month -> Feb 28/29)
  if (dt.getDate() !== base.getDate()) {
    dt.setDate(0);
  }
  return formatISODate(dt);
}

export function diffMonthsBetween(startDateStr, endDateStr) {
  const start = parseISODate(startDateStr);
  const end = parseISODate(endDateStr);
  if (!start || !end) return 0;
  const months =
    (end.getFullYear() - start.getFullYear()) * 12 + (end.getMonth() - start.getMonth());
  return Math.max(0, months);
}

/**
 * Computes core loan summary for Reducing Balance, Flat Interest, or 0% loans.
 */
export function calculateLoanSummary({
  principal,
  annualRate,
  durationMonths,
  interestMethod = 'reducing', // 'reducing' | 'flat'
  startDate,
}) {
  const P = Math.max(0, Number(principal) || 0);
  const rate = Math.max(0, Number(annualRate) || 0);
  const n = Math.max(1, Math.round(Number(durationMonths) || 0));
  const start = parseISODate(startDate) ? startDate : formatISODate(new Date());

  if (P <= 0 || !Number.isFinite(n) || n <= 0) {
    return {
      isValid: false,
      principal: P,
      annualRate: rate,
      durationMonths: n,
      interestMethod,
      emi: 0,
      totalInterest: 0,
      totalRepayment: 0,
      completionDate: addMonthsISO(start, n),
      nextEmiDate: addMonthsISO(start, 1),
    };
  }

  let emi = 0;
  let totalInterest = 0;
  let totalRepayment = 0;

  if (rate === 0) {
    emi = roundINR(P / n);
    totalInterest = 0;
    totalRepayment = roundINR(P);
  } else if (interestMethod === 'flat') {
    const years = n / 12;
    totalInterest = roundINR((P * rate * years) / 100);
    totalRepayment = roundINR(P + totalInterest);
    emi = roundINR(totalRepayment / n);
  } else {
    // Reducing Balance
    const r = rate / 12 / 100;
    const factor = Math.pow(1 + r, n);
    emi = roundINR((P * r * factor) / (factor - 1));
    totalRepayment = roundINR(emi * n);
    totalInterest = roundINR(Math.max(0, totalRepayment - P));
  }

  return {
    isValid: true,
    principal: roundINR(P),
    annualRate: rate,
    durationMonths: n,
    interestMethod,
    emi,
    totalInterest,
    totalRepayment,
    completionDate: addMonthsISO(start, n),
    nextEmiDate: addMonthsISO(start, 1),
  };
}

/**
 * Generates a monthly EMI repayment schedule and maps recorded payments onto instalments.
 * Never marks an EMI as paid automatically without a recorded payment.
 */
export function generateRepaymentSchedule(debt, payments = []) {
  const P = Math.max(0, Number(debt?.totalAmount) || 0);
  const rate = Math.max(0, Number(debt?.interestRate) || 0);
  const start = parseISODate(debt?.startDate || debt?.borrowingDate)
    ? debt.startDate || debt.borrowingDate
    : formatISODate(new Date());
  const duration =
    Number(debt?.durationMonths) > 0
      ? Math.round(Number(debt.durationMonths))
      : Math.max(1, diffMonthsBetween(start, debt?.dueDate) || 12);
  const method = debt?.interestMethod === 'flat' ? 'flat' : 'reducing';

  const summary = calculateLoanSummary({
    principal: P,
    annualRate: rate,
    durationMonths: duration,
    interestMethod: method,
    startDate: start,
  });

  if (!summary.isValid) return [];

  const sortedPayments = [...payments].sort((a, b) =>
    String(a.date || '').localeCompare(String(b.date || ''))
  );
  let totalPaidApplied = sortedPayments.reduce(
    (sum, p) => sum + (Number(p.principalPaid) || 0) + (Number(p.interestPaid) || 0),
    0
  );

  const todayISO = formatISODate(new Date());
  const schedule = [];
  let remainingPrincipal = P;
  const r = rate / 12 / 100;
  const flatMonthlyInterest = method === 'flat' ? roundINR(summary.totalInterest / duration) : 0;

  for (let i = 1; i <= duration; i++) {
    const dueDate = addMonthsISO(start, i);
    let interestComp = 0;
    let principalComp = 0;
    let emiAmt = summary.emi;

    if (rate === 0) {
      interestComp = 0;
      principalComp = i === duration ? roundINR(remainingPrincipal) : roundINR(P / duration);
      emiAmt = principalComp;
    } else if (method === 'flat') {
      interestComp = flatMonthlyInterest;
      principalComp = i === duration ? roundINR(remainingPrincipal) : roundINR(P / duration);
      emiAmt = roundINR(principalComp + interestComp);
    } else {
      interestComp = roundINR(remainingPrincipal * r);
      principalComp =
        i === duration ? roundINR(remainingPrincipal) : roundINR(Math.min(remainingPrincipal, emiAmt - interestComp));
      emiAmt = roundINR(principalComp + interestComp);
    }

    remainingPrincipal = roundINR(Math.max(0, remainingPrincipal - principalComp));

    let status = 'Upcoming';
    if (totalPaidApplied >= emiAmt - 0.5 && emiAmt > 0) {
      status = 'Paid';
      totalPaidApplied = roundINR(Math.max(0, totalPaidApplied - emiAmt));
    } else if (dueDate < todayISO) {
      status = 'Overdue';
    }

    schedule.push({
      instalmentNumber: i,
      dueDate,
      emiAmount: emiAmt,
      principalComponent: principalComp,
      interestComponent: interestComp,
      remainingBalance: remainingPrincipal,
      status,
    });
  }

  return schedule;
}
