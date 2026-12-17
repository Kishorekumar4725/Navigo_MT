/**
 * Task date/time parsing, automatic expiry detection, and categorization helpers
 * using the device's local clock.
 */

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

function parseTimeString(dueTime) {
  if (!dueTime || typeof dueTime !== 'string') return null;
  const trimmed = dueTime.trim();
  if (!trimmed) return null;

  // Match 12-hour format: "9:00 AM", "4:30 pm"
  const ampmMatch = trimmed.match(/^(\d{1,2})(?::(\d{2}))?\s*(am|pm)$/i);
  if (ampmMatch) {
    let hours = Number(ampmMatch[1]);
    const minutes = Number(ampmMatch[2] || 0);
    const period = ampmMatch[3].toLowerCase();
    if (hours === 12) hours = 0;
    if (period === 'pm') hours += 12;
    if (hours >= 0 && hours <= 23 && minutes >= 0 && minutes <= 59) {
      return { hours, minutes };
    }
  }

  // Match 24-hour format: "14:30", "09:15"
  const h24Match = trimmed.match(/^(\d{1,2}):(\d{2})$/);
  if (h24Match) {
    const hours = Number(h24Match[1]);
    const minutes = Number(h24Match[2]);
    if (hours >= 0 && hours <= 23 && minutes >= 0 && minutes <= 59) {
      return { hours, minutes };
    }
  }

  return null;
}

function parseDateString(dueDate, now = new Date()) {
  if (!dueDate || typeof dueDate !== 'string') {
    return new Date(now.getFullYear(), now.getMonth(), now.getDate());
  }

  const trimmed = dueDate.trim();
  if (!trimmed) {
    return new Date(now.getFullYear(), now.getMonth(), now.getDate());
  }

  const lower = trimmed.toLowerCase();
  if (lower === 'today') {
    return new Date(now.getFullYear(), now.getMonth(), now.getDate());
  }
  if (lower === 'tomorrow') {
    return new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  }
  if (lower === 'this week') {
    const daysUntilSunday = (7 - now.getDay()) % 7;
    return new Date(now.getFullYear(), now.getMonth(), now.getDate() + daysUntilSunday);
  }

  // Match ISO "YYYY-MM-DD"
  const isoMatch = trimmed.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (isoMatch) {
    return new Date(Number(isoMatch[1]), Number(isoMatch[2]) - 1, Number(isoMatch[3]));
  }

  // Match "DD/MM/YYYY" or "DD-MM-YYYY"
  const dmyMatch = trimmed.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
  if (dmyMatch) {
    return new Date(Number(dmyMatch[3]), Number(dmyMatch[2]) - 1, Number(dmyMatch[1]));
  }

  // Match "15 Dec" or "15 Dec 2026"
  const textMonthMatch = trimmed.match(/^(\d{1,2})\s+([A-Za-z]{3,})(?:\s+(\d{4}))?$/);
  if (textMonthMatch) {
    const day = Number(textMonthMatch[1]);
    const monthKey = textMonthMatch[2].slice(0, 3).toLowerCase();
    const year = textMonthMatch[3] ? Number(textMonthMatch[3]) : now.getFullYear();
    if (monthKey in MONTHS_MAP) {
      return new Date(year, MONTHS_MAP[monthKey], day);
    }
  }

  const fallback = new Date(trimmed);
  if (!Number.isNaN(fallback.getTime())) {
    return new Date(fallback.getFullYear(), fallback.getMonth(), fallback.getDate());
  }

  return new Date(now.getFullYear(), now.getMonth(), now.getDate());
}

/**
 * Resolves a task's local due Date object from dueDate and dueTime strings.
 * When dueTime is omitted, defaults to end of that day (23:59:59).
 */
export function parseTaskDueDateTime(dueDate, dueTime, now = new Date()) {
  const baseDate = parseDateString(dueDate, now);
  const parsedTime = parseTimeString(dueTime);

  if (parsedTime) {
    return new Date(
      baseDate.getFullYear(),
      baseDate.getMonth(),
      baseDate.getDate(),
      parsedTime.hours,
      parsedTime.minutes,
      0,
      0
    );
  }

  return new Date(
    baseDate.getFullYear(),
    baseDate.getMonth(),
    baseDate.getDate(),
    23,
    59,
    59,
    999
  );
}

/**
 * Computes authoritative status: 'completed' | 'expired' | 'pending'.
 * Completed tasks never become expired.
 */
export function computeTaskStatus(task, now = new Date()) {
  if (task?.isCompleted || task?.completed) {
    return 'completed';
  }
  const dueDt = parseTaskDueDateTime(task?.dueDate, task?.dueTime, now);
  if (dueDt.getTime() < now.getTime()) {
    return 'expired';
  }
  return 'pending';
}

/**
 * Categorizes an active/incomplete task into 'today' | 'upcoming' | 'overdue'.
 */
export function getPendingSectionKey(task, now = new Date()) {
  const dueDt = parseTaskDueDateTime(task?.dueDate, task?.dueTime, now);
  if (dueDt.getTime() < now.getTime()) {
    return 'overdue';
  }
  const startOfTomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  if (dueDt.getTime() < startOfTomorrow.getTime()) {
    return 'today';
  }
  return 'upcoming';
}

export function formatTaskTimestamp(ts) {
  if (!ts) return '';
  const date = typeof ts.toDate === 'function' ? ts.toDate() : new Date(ts);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
}
