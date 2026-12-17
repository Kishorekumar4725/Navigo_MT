import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Bell, User } from 'lucide-react-native';

import { COLORS, RADIUS, SHADOWS, SPACING } from '@/constants/dashboardTheme';
import { getGreeting } from '@/utils/formatters';

/**
 * Top greeting header displaying app identity, user greeting, profile, and notifications.
 */
export default function DashboardHeader({
  user,
  unreadCount = 0,
  onPressProfile,
  onPressNotifications,
}) {
  const greeting = getGreeting();

  return (
    <View style={styles.container}>
      <View style={styles.leftGroup}>
        <View style={styles.brandRow}>
          <View style={styles.brandDot} />
          <Text style={styles.brandLabel}>Navigo_MT</Text>
        </View>
        <Text style={styles.greetingText}>
          {greeting}, <Text style={styles.userName}>{user.firstName}</Text>
        </Text>
      </View>

      <View style={styles.actionsRow}>
        <Pressable
          onPress={onPressNotifications}
          accessibilityRole="button"
          accessibilityLabel="Open notifications"
          style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}>
          <Bell size={20} color={COLORS.textPrimary} strokeWidth={2} />
          {unreadCount > 0 && <View style={styles.badgeDot} />}
        </Pressable>

        <Pressable
          onPress={onPressProfile}
          accessibilityRole="button"
          accessibilityLabel="Open user profile"
          style={({ pressed }) => [styles.profileButton, pressed && styles.pressed]}>
          {user.initials ? (
            <Text style={styles.initialsText}>{user.initials}</Text>
          ) : (
            <User size={19} color={COLORS.primaryDark} strokeWidth={2.2} />
          )}
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: SPACING.sm,
  },
  leftGroup: {
    flex: 1,
    paddingRight: SPACING.md,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 2,
  },
  brandDot: {
    width: 8,
    height: 8,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.primary,
  },
  brandLabel: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    color: COLORS.primary,
  },
  greetingText: {
    fontSize: 22,
    fontWeight: '600',
    color: COLORS.textSecondary,
    letterSpacing: -0.3,
  },
  userName: {
    color: COLORS.textPrimary,
    fontWeight: '700',
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  iconButton: {
    width: 42,
    height: 42,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    ...SHADOWS.card,
  },
  badgeDot: {
    position: 'absolute',
    top: 10,
    right: 11,
    width: 8,
    height: 8,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.primary,
    borderWidth: 1.5,
    borderColor: COLORS.surface,
  },
  profileButton: {
    width: 42,
    height: 42,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.primaryLight,
    borderWidth: 1.5,
    borderColor: COLORS.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  initialsText: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.primaryDark,
  },
  pressed: {
    opacity: 0.78,
    transform: [{ scale: 0.97 }],
  },
});
