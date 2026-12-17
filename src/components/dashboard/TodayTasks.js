import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Check, Clock } from 'lucide-react-native';

import { COLORS, RADIUS, SHADOWS, SPACING } from '@/constants/dashboardTheme';

const PRIORITY_STYLES = {
  High: { bg: COLORS.expenseBg, text: COLORS.expense },
  Medium: { bg: COLORS.warningBg, text: COLORS.warning },
  Low: { bg: COLORS.primaryLight, text: COLORS.primaryDark },
};

/**
 * Today's tasks checklist with interactive completion checkboxes.
 */
export default function TodayTasks({ tasks, onToggleTask, onPressAddTask }) {
  const pendingCount = tasks.filter((task) => !task.completed).length;

  return (
    <View style={styles.section}>
      <View style={styles.headerRow}>
        <View style={styles.titleRow}>
          <Text style={styles.sectionTitle}>Today&apos;s Tasks</Text>
          <View style={styles.countBadge}>
            <Text style={styles.countText}>{pendingCount} pending</Text>
          </View>
        </View>

        <Pressable
          onPress={onPressAddTask}
          accessibilityRole="button"
          style={({ pressed }) => [styles.addLinkBtn, pressed && styles.pressed]}>
          <Text style={styles.addLinkText}>+ New Task</Text>
        </Pressable>
      </View>

      <View style={styles.card}>
        {tasks.length === 0 ? (
          <View style={styles.emptyRow}>
            <Text style={styles.emptyText}>No tasks yet. Tap + New Task to add one.</Text>
          </View>
        ) : (
          tasks.map((task, index) => {
            const isLast = index === tasks.length - 1;
            const priorityStyle = PRIORITY_STYLES[task.priority] || PRIORITY_STYLES.Low;

            return (
              <Pressable
                key={task.id}
                onPress={() => onToggleTask(task.id)}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: task.completed }}
                style={({ pressed }) => [
                  styles.taskRow,
                  !isLast && styles.taskRowBorder,
                  pressed && styles.rowPressed,
                ]}>
                <View style={[styles.checkbox, task.completed && styles.checkboxChecked]}>
                  {task.completed && <Check size={14} color={COLORS.textOnPrimary} strokeWidth={3} />}
                </View>

                <View style={styles.taskContent}>
                  <Text
                    style={[styles.taskTitle, task.completed && styles.taskTitleCompleted]}
                    numberOfLines={1}>
                    {task.title}
                  </Text>
                  <View style={styles.taskMetaRow}>
                    <Clock size={12} color={COLORS.textMuted} strokeWidth={2} />
                    <Text style={styles.taskTime}>
                      {[task.dueDate, task.dueTime].filter(Boolean).join(' • ') || 'Today'}
                    </Text>
                  </View>
                </View>

                <View style={[styles.priorityPill, { backgroundColor: priorityStyle.bg }]}>
                  <Text style={[styles.priorityText, { color: priorityStyle.text }]}>
                    {task.priority}
                  </Text>
                </View>
              </Pressable>
            );
          })
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: SPACING.md,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: COLORS.textPrimary,
    letterSpacing: -0.2,
  },
  countBadge: {
    backgroundColor: COLORS.primaryLight,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: RADIUS.pill,
  },
  countText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.primaryDark,
  },
  addLinkBtn: {
    paddingVertical: 2,
  },
  addLinkText: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.primary,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.xl,
    borderWidth: 1,
    borderColor: COLORS.border,
    overflow: 'hidden',
    ...SHADOWS.card,
  },
  taskRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: SPACING.md,
    paddingHorizontal: SPACING.lg,
    gap: SPACING.md,
  },
  taskRowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  rowPressed: {
    backgroundColor: COLORS.surfaceMuted,
  },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxChecked: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  taskContent: {
    flex: 1,
    gap: 3,
  },
  taskTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  taskTitleCompleted: {
    textDecorationLine: 'line-through',
    color: COLORS.textMuted,
  },
  taskMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  taskTime: {
    fontSize: 12,
    color: COLORS.textMuted,
  },
  priorityPill: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: RADIUS.pill,
  },
  priorityText: {
    fontSize: 11,
    fontWeight: '700',
  },
  pressed: {
    opacity: 0.75,
  },
  emptyRow: {
    paddingVertical: SPACING.lg,
    paddingHorizontal: SPACING.lg,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 13,
    color: COLORS.textMuted,
  },
});
