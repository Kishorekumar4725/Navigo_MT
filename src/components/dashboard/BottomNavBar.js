import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  ArrowLeftRight,
  BarChart3,
  CheckSquare,
  Home,
  Landmark,
} from 'lucide-react-native';

import { COLORS, RADIUS, SPACING } from '@/constants/dashboardTheme';

const NAV_ITEMS = [
  { id: 'Home', label: 'Home', icon: Home },
  { id: 'Accounts', label: 'Accounts', icon: Landmark },
  { id: 'Transactions', label: 'Transactions', icon: ArrowLeftRight },
  { id: 'To-Do', label: 'To-Do', icon: CheckSquare },
  { id: 'Analytics', label: 'Analytics', icon: BarChart3 },
];

/**
 * Fixed bottom navigation bar for Home, Accounts, Transactions, To-Do, and Analytics.
 */
export default function BottomNavBar({ activeTab = 'Home', onSelectTab }) {
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.wrapper, { paddingBottom: Math.max(insets.bottom, SPACING.sm) }]}>
      <View style={styles.innerRow}>
        {NAV_ITEMS.map((item) => {
          const IconComponent = item.icon;
          const isActive = activeTab === item.id;

          return (
            <Pressable
              key={item.id}
              onPress={() => onSelectTab(item.id)}
              accessibilityRole="tab"
              accessibilityState={{ selected: isActive }}
              accessibilityLabel={item.label}
              style={({ pressed }) => [styles.tabItem, pressed && styles.pressed]}>
              <View style={[styles.iconPill, isActive && styles.iconPillActive]}>
                <IconComponent
                  size={20}
                  color={isActive ? COLORS.primary : COLORS.textMuted}
                  strokeWidth={isActive ? 2.4 : 1.9}
                />
              </View>
              <Text style={[styles.tabLabel, isActive && styles.tabLabelActive]} numberOfLines={1}>
                {item.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    backgroundColor: COLORS.surface,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingTop: SPACING.sm,
    paddingHorizontal: SPACING.sm,
  },
  innerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    maxWidth: 680,
    width: '100%',
    alignSelf: 'center',
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    paddingVertical: 2,
  },
  iconPill: {
    paddingHorizontal: 14,
    paddingVertical: 5,
    borderRadius: RADIUS.pill,
  },
  iconPillActive: {
    backgroundColor: COLORS.primaryLight,
  },
  tabLabel: {
    fontSize: 11,
    fontWeight: '500',
    color: COLORS.textMuted,
  },
  tabLabelActive: {
    color: COLORS.primaryDark,
    fontWeight: '700',
  },
  pressed: {
    opacity: 0.75,
  },
});
