/**
 * Formatting helpers for Navigo_MT currency (INR) and time-of-day greetings.
 */

/**
 * Formats a numeric value using the Indian numbering system without rounding off decimals
 * (e.g., ₹2,48,650 or ₹2,48,650.75).
 */
export function formatINR(amount, options = {}) {
  const { showSign = false, decimals, hidden = false } = options;

  if (hidden) {
    return '₹ ••••••';
  }

  const numericValue = Number(amount) || 0;
  const absValue = Math.abs(numericValue);
  const hasExplicitDecimals = typeof decimals === 'number';
  const minDigits = hasExplicitDecimals ? decimals : Number.isInteger(absValue) ? 0 : 2;
  const maxDigits = hasExplicitDecimals ? decimals : 6;

  let formattedNumber;
  try {
    formattedNumber = new Intl.NumberFormat('en-IN', {
      minimumFractionDigits: minDigits,
      maximumFractionDigits: maxDigits,
    }).format(absValue);
  } catch {
    formattedNumber = formatIndianDigitsFallback(absValue, minDigits, maxDigits);
  }

  const sign = showSign
    ? numericValue > 0
      ? '+ '
      : numericValue < 0
        ? '- '
        : ''
    : numericValue < 0
      ? '-'
      : '';

  return `${sign}₹${formattedNumber}`;
}

function formatIndianDigitsFallback(value, minDigits, maxDigits) {
  const raw = minDigits === maxDigits ? value.toFixed(minDigits) : String(value);
  const [integerPart, rawDecimalPart = ''] = raw.split('.');
  const trimmedDecimal = rawDecimalPart.slice(0, maxDigits);
  const paddedDecimal =
    trimmedDecimal.length < minDigits
      ? trimmedDecimal.padEnd(minDigits, '0')
      : trimmedDecimal;

  const lastThree = integerPart.slice(-3);
  const otherDigits = integerPart.slice(0, -3);
  const grouped =
    otherDigits.length > 0
      ? `${otherDigits.replace(/\B(?=(\d{2})+(?!\d))/g, ',')},${lastThree}`
      : lastThree;

  return paddedDecimal.length > 0 ? `${grouped}.${paddedDecimal}` : grouped;
}

/**
 * Returns a contextual greeting based on the local clock.
 */
export function getGreeting(date = new Date()) {
  const hour = date.getHours();
  if (hour < 12) return 'Good Morning';
  if (hour < 17) return 'Good Afternoon';
  return 'Good Evening';
}

/**
 * Formats a Firestore Timestamp, Date, or ISO string into a readable label.
 */
export function formatTransactionTime(dateInput, now = new Date()) {
  const date =
    dateInput && typeof dateInput.toDate === 'function'
      ? dateInput.toDate()
      : dateInput instanceof Date
        ? dateInput
        : dateInput
          ? new Date(dateInput)
          : new Date();

  if (Number.isNaN(date.getTime())) {
    return 'Just now';
  }

  const diffMs = now.getTime() - date.getTime();
  if (diffMs >= 0 && diffMs < 60 * 1000) {
    return 'Just now';
  }

  const timeLabel = date.toLocaleTimeString('en-IN', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });

  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfDate = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const dayDiff = Math.round((startOfToday.getTime() - startOfDate.getTime()) / (24 * 60 * 60 * 1000));

  if (dayDiff === 0) return `Today, ${timeLabel}`;
  if (dayDiff === 1) return `Yesterday, ${timeLabel}`;

  const dateLabel = date.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
  });
  return `${dateLabel}, ${timeLabel}`;
}
