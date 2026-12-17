import React, { useEffect, useMemo, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { ChevronLeft, ChevronRight, X } from 'lucide-react-native';

import { COLORS, RADIUS, SPACING } from '@/constants/dashboardTheme';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

function toIsoDate(year, monthIndex, day) {
  const m = String(monthIndex + 1).padStart(2, '0');
  const d = String(day).padStart(2, '0');
  return `${year}-${m}-${d}`;
}

function parseIsoOrToday(value) {
  if (value && typeof value === 'string') {
    const m = value.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
    if (m) {
      return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
    }
  }
  return new Date();
}

/**
 * Reusable green-and-white calendar date picker modal returning YYYY-MM-DD strings.
 */
export default function CalendarDatePickerModal({
  visible,
  title = 'Select Due Date',
  selectedDate = '',
  onSelectDate,
  onClose,
}) {
  const initialDate = useMemo(() => parseIsoOrToday(selectedDate), [selectedDate]);
  const [viewYear, setViewYear] = useState(initialDate.getFullYear());
  const [viewMonth, setViewMonth] = useState(initialDate.getMonth());

  useEffect(() => {
    if (visible) {
      const base = parseIsoOrToday(selectedDate);
      setViewYear(base.getFullYear());
      setViewMonth(base.getMonth());
    }
  }, [visible, selectedDate]);

  const today = new Date();
  const todayIso = toIsoDate(today.getFullYear(), today.getMonth(), today.getDate());

  const calendarCells = useMemo(() => {
    const firstDayOfMonth = new Date(viewYear, viewMonth, 1).getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const cells = [];

    for (let i = 0; i < firstDayOfMonth; i += 1) {
      cells.push(null);
    }
    for (let day = 1; day <= daysInMonth; day += 1) {
      cells.push(day);
    }
    return cells;
  }, [viewYear, viewMonth]);

  const goPrevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const goNextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const pickShortcut = (daysAhead) => {
    const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() + daysAhead);
    onSelectDate(toIsoDate(d.getFullYear(), d.getMonth(), d.getDate()));
    onClose();
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <View style={styles.card}>
          <View style={styles.header}>
            <Text style={styles.title}>{title}</Text>
            <Pressable onPress={onClose} style={styles.closeBtn} accessibilityLabel="Close calendar">
              <X size={17} color={COLORS.textSecondary} />
            </Pressable>
          </View>

          <View style={styles.shortcutsRow}>
            <Pressable onPress={() => pickShortcut(0)} style={styles.shortcutChip}>
              <Text style={styles.shortcutText}>Today</Text>
            </Pressable>
            <Pressable onPress={() => pickShortcut(7)} style={styles.shortcutChip}>
              <Text style={styles.shortcutText}>+7 Days</Text>
            </Pressable>
            <Pressable onPress={() => pickShortcut(30)} style={styles.shortcutChip}>
              <Text style={styles.shortcutText}>+30 Days</Text>
            </Pressable>
          </View>

          <View style={styles.monthBar}>
            <Pressable onPress={goPrevMonth} style={styles.navBtn} accessibilityLabel="Previous month">
              <ChevronLeft size={18} color={COLORS.primaryDark} />
            </Pressable>
            <Text style={styles.monthLabel}>
              {MONTHS[viewMonth]} {viewYear}
            </Text>
            <Pressable onPress={goNextMonth} style={styles.navBtn} accessibilityLabel="Next month">
              <ChevronRight size={18} color={COLORS.primaryDark} />
            </Pressable>
          </View>

          <View style={styles.weekdaysRow}>
            {WEEKDAYS.map((day) => (
              <Text key={day} style={styles.weekdayText}>
                {day}
              </Text>
            ))}
          </View>

          <View style={styles.grid}>
            {calendarCells.map((day, idx) => {
              if (!day) {
                return <View key={`empty-${idx}`} style={styles.dayCell} />;
              }
              const iso = toIsoDate(viewYear, viewMonth, day);
              const isSelected = selectedDate === iso;
              const isToday = todayIso === iso;

              return (
                <Pressable
                  key={iso}
                  onPress={() => {
                    onSelectDate(iso);
                    onClose();
                  }}
                  style={[
                    styles.dayCell,
                    isToday && styles.todayCell,
                    isSelected && styles.selectedCell,
                  ]}>
                  <Text
                    style={[
                      styles.dayText,
                      isToday && styles.todayText,
                      isSelected && styles.selectedText,
                    ]}>
                    {day}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: COLORS.overlay,
    justifyContent: 'center',
    alignItems: 'center',
    padding: SPACING.lg,
  },
  card: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.xl,
    padding: SPACING.lg,
    gap: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  closeBtn: {
    width: 30,
    height: 30,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shortcutsRow: {
    flexDirection: 'row',
    gap: SPACING.xs,
  },
  shortcutChip: {
    flex: 1,
    backgroundColor: COLORS.surfaceTint,
    borderWidth: 1,
    borderColor: COLORS.primarySoft,
    borderRadius: RADIUS.pill,
    paddingVertical: 6,
    alignItems: 'center',
  },
  shortcutText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.primaryDark,
  },
  monthBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  navBtn: {
    width: 34,
    height: 34,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  monthLabel: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  weekdaysRow: {
    flexDirection: 'row',
  },
  weekdayText: {
    width: '14.28%',
    textAlign: 'center',
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.textMuted,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  dayCell: {
    width: '14.28%',
    aspectRatio: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: RADIUS.pill,
  },
  todayCell: {
    backgroundColor: COLORS.primaryLight,
  },
  selectedCell: {
    backgroundColor: COLORS.primary,
  },
  dayText: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  todayText: {
    color: COLORS.primaryDark,
    fontWeight: '700',
  },
  selectedText: {
    color: COLORS.textOnPrimary,
    fontWeight: '800',
  },
});
