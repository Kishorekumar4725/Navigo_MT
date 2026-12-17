import React, { useRef } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import {
  AlertTriangle,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Pencil,
  RotateCcw,
  Trash2,
} from 'lucide-react-native';

import { COLORS, RADIUS, SHADOWS, SPACING } from '@/constants/dashboardTheme';
import { formatTaskTimestamp } from '@/utils/taskUtils';

const PRIORITY_STYLES = {
  High: { bg: COLORS.expenseBg, text: COLORS.expense },
  Medium: { bg: COLORS.warningBg, text: COLORS.warning },
  Low: { bg: COLORS.primaryLight, text: COLORS.primaryDark },
};

/**
 * Reusable task card supporting active tasks (with animated checkbox + edit/delete),
 * completed history items, and expired history items (reopen, complete, delete).
 */
export default function TaskCard({
  task,
  variant = 'active', // 'active' | 'completed' | 'expired'
  onToggleComplete,
  onEdit,
  onDelete,
  onReopen,
}) {
  const scaleAnim = useRef(new Animated.Value(1)).current;
  const priorityStyle = PRIORITY_STYLES[task.priority] || PRIORITY_STYLES.Low;
  const dueDisplay = [task.dueDate, task.dueTime].filter(Boolean).join(' • ') || 'No due date';
  const completedDateLabel = formatTaskTimestamp(task.completedAt);

  const handlePressCheckbox = () => {
    Animated.sequence([
      Animated.spring(scaleAnim, {
        toValue: 1.22,
        useNativeDriver: true,
        speed: 40,
      }),
      Animated.spring(scaleAnim, {
        toValue: 1,
        useNativeDriver: true,
        speed: 30,
      }),
    ]).start();
    onToggleComplete?.(task);
  };

  return (
    <View
      style={[
        styles.card,
        variant === 'expired' && styles.cardExpired,
        variant === 'completed' && styles.cardCompleted,
      ]}>
      <View style={styles.topRow}>
        {variant === 'active' ? (
          <Pressable
            onPress={handlePressCheckbox}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: task.isCompleted }}
            style={styles.checkboxHitArea}>
            <Animated.View
              style={[
                styles.checkbox,
                task.isCompleted && styles.checkboxChecked,
                { transform: [{ scale: scaleAnim }] },
              ]}>
              {task.isCompleted && (
                <Check size={14} color={COLORS.textOnPrimary} strokeWidth={3} />
              )}
            </Animated.View>
          </Pressable>
        ) : variant === 'completed' ? (
          <View style={styles.statusIconCompleted}>
            <CheckCircle2 size={18} color={COLORS.income} strokeWidth={2.3} />
          </View>
        ) : (
          <View style={styles.statusIconExpired}>
            <AlertTriangle size={17} color={COLORS.expense} strokeWidth={2.3} />
          </View>
        )}

        <View style={styles.contentWrap}>
          <View style={styles.titleRow}>
            <Text
              style={[
                styles.title,
                (task.isCompleted || variant === 'completed') && styles.titleCompleted,
              ]}
              numberOfLines={2}>
              {task.title}
            </Text>

            <View style={[styles.priorityPill, { backgroundColor: priorityStyle.bg }]}>
              <Text style={[styles.priorityText, { color: priorityStyle.text }]}>
                {task.priority}
              </Text>
            </View>
          </View>

          {!!task.description && (
            <Text style={styles.description} numberOfLines={3}>
              {task.description}
            </Text>
          )}

          <View style={styles.metaRow}>
            <View style={styles.metaChip}>
              {task.dueDate ? (
                <Calendar size={12} color={COLORS.textMuted} strokeWidth={2} />
              ) : (
                <Clock size={12} color={COLORS.textMuted} strokeWidth={2} />
              )}
              <Text style={styles.metaText}>
                {variant === 'expired' ? `Expired: ${dueDisplay}` : dueDisplay}
              </Text>
            </View>

            {variant === 'completed' && (
              <View style={styles.completedBadge}>
                <Text style={styles.completedBadgeText}>Completed</Text>
              </View>
            )}

            {variant === 'expired' && (
              <View style={styles.expiredBadge}>
                <Text style={styles.expiredBadgeText}>Expired</Text>
              </View>
            )}
          </View>

          {variant === 'completed' && !!completedDateLabel && (
            <Text style={styles.completedAtText}>Completed on {completedDateLabel}</Text>
          )}
        </View>
      </View>

      {/* Action Footer */}
      <View style={styles.actionsFooter}>
        {variant === 'active' && (
          <>
            <Pressable
              onPress={() => onEdit?.(task)}
              style={({ pressed }) => [styles.actionBtn, pressed && styles.pressed]}>
              <Pencil size={13} color={COLORS.primaryDark} strokeWidth={2.1} />
              <Text style={styles.actionText}>Edit</Text>
            </Pressable>
            <Pressable
              onPress={() => onDelete?.(task)}
              style={({ pressed }) => [styles.actionBtnDanger, pressed && styles.pressed]}>
              <Trash2 size={13} color={COLORS.expense} strokeWidth={2.1} />
              <Text style={styles.actionTextDanger}>Delete</Text>
            </Pressable>
          </>
        )}

        {variant === 'completed' && (
          <Pressable
            onPress={() => onDelete?.(task)}
            style={({ pressed }) => [styles.actionBtnDanger, pressed && styles.pressed]}>
            <Trash2 size={13} color={COLORS.expense} strokeWidth={2.1} />
            <Text style={styles.actionTextDanger}>Delete</Text>
          </Pressable>
        )}

        {variant === 'expired' && (
          <>
            <Pressable
              onPress={() => onReopen?.(task)}
              style={({ pressed }) => [styles.actionBtn, pressed && styles.pressed]}>
              <RotateCcw size={13} color={COLORS.primaryDark} strokeWidth={2.2} />
              <Text style={styles.actionText}>Reopen</Text>
            </Pressable>
            <Pressable
              onPress={() => onToggleComplete?.(task)}
              style={({ pressed }) => [styles.actionBtnSuccess, pressed && styles.pressed]}>
              <Check size={13} color={COLORS.income} strokeWidth={2.4} />
              <Text style={styles.actionTextSuccess}>Complete</Text>
            </Pressable>
            <Pressable
              onPress={() => onDelete?.(task)}
              style={({ pressed }) => [styles.actionBtnDanger, pressed && styles.pressed]}>
              <Trash2 size={13} color={COLORS.expense} strokeWidth={2.1} />
              <Text style={styles.actionTextDanger}>Delete</Text>
            </Pressable>
          </>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    padding: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: SPACING.sm,
    ...SHADOWS.card,
  },
  cardExpired: {
    borderColor: '#FECACA',
  },
  cardCompleted: {
    borderColor: COLORS.primarySoft,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: SPACING.md,
  },
  checkboxHitArea: {
    paddingTop: 2,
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
  statusIconCompleted: {
    width: 30,
    height: 30,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.incomeBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusIconExpired: {
    width: 30,
    height: 30,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.expenseBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  contentWrap: {
    flex: 1,
    gap: 5,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: SPACING.sm,
  },
  title: {
    flex: 1,
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.textPrimary,
    lineHeight: 20,
  },
  titleCompleted: {
    textDecorationLine: 'line-through',
    color: COLORS.textMuted,
  },
  priorityPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADIUS.pill,
  },
  priorityText: {
    fontSize: 10,
    fontWeight: '700',
  },
  description: {
    fontSize: 12,
    color: COLORS.textSecondary,
    lineHeight: 17,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: SPACING.sm,
    marginTop: 2,
  },
  metaChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  metaText: {
    fontSize: 11,
    color: COLORS.textMuted,
    fontWeight: '500',
  },
  completedBadge: {
    backgroundColor: COLORS.incomeBg,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: RADIUS.pill,
  },
  completedBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: COLORS.income,
  },
  expiredBadge: {
    backgroundColor: COLORS.expenseBg,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: RADIUS.pill,
  },
  expiredBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: COLORS.expense,
  },
  completedAtText: {
    fontSize: 11,
    color: COLORS.income,
    fontWeight: '600',
  },
  actionsFooter: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: SPACING.sm,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingTop: SPACING.sm,
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.surfaceMuted,
  },
  actionText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.primaryDark,
  },
  actionBtnSuccess: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.incomeBg,
  },
  actionTextSuccess: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.income,
  },
  actionBtnDanger: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.expenseBg,
  },
  actionTextDanger: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.expense,
  },
  pressed: {
    opacity: 0.78,
  },
});
