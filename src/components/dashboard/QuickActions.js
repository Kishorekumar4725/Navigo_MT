import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ArrowLeftRight, ListPlus, Minus, Plus } from 'lucide-react-native';

import { COLORS, RADIUS, SHADOWS, SPACING } from '@/constants/dashboardTheme';

const QUICK_ACTIONS = [
  {
    id: 'expense',
    label: 'Add\nExpense',
    icon: Minus,
    iconColor: COLORS.expense,
    iconBg: COLORS.expenseBg,
  },
  {
    id: 'income',
    label: 'Add\nIncome',
    icon: Plus,
    iconColor: COLORS.income,
    iconBg: COLORS.incomeBg,
  },
  {
    id: 'transfer',
    label: 'Transfer\nMoney',
    icon: ArrowLeftRight,
    iconColor: COLORS.transfer,
    iconBg: COLORS.transferBg,
  },
  {
    id: 'task',
    label: 'Add\nTask',
    icon: ListPlus,
    iconColor: COLORS.primaryDark,
    iconBg: COLORS.primaryLight,
  },
];

/**
 * 4-column responsive quick action grid for logging expenses, income, transfers, and tasks.
 */
export default function QuickActions({ onActionPress }) {
  return (
    <View style={styles.container}>
      {QUICK_ACTIONS.map((action) => {
        const IconComponent = action.icon;

        return (
          <Pressable
            key={action.id}
            onPress={() => onActionPress(action.id)}
            accessibilityRole="button"
            accessibilityLabel={action.label.replace('\n', ' ')}
            style={({ pressed }) => [styles.actionItem, pressed && styles.pressed]}>
            <View style={[styles.iconBox, { backgroundColor: action.iconBg }]}>
              <IconComponent size={20} color={action.iconColor} strokeWidth={2.3} />
            </View>
            <Text style={styles.label}>{action.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: SPACING.sm,
  },
  actionItem: {
    flex: 1,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    paddingVertical: SPACING.md,
    paddingHorizontal: SPACING.xs,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
    ...SHADOWS.card,
  },
  iconBox: {
    width: 44,
    height: 44,
    borderRadius: RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: SPACING.sm,
  },
  label: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textPrimary,
    textAlign: 'center',
    lineHeight: 16,
  },
  pressed: {
    opacity: 0.85,
    transform: [{ scale: 0.97 }],
  },
});
