import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Banknote, Building2, ChevronRight, Eye, EyeOff, Landmark, Smartphone } from 'lucide-react-native';

import { COLORS, RADIUS, SHADOWS, SPACING } from '@/constants/dashboardTheme';
import { formatINR } from '@/utils/formatters';

const ACCOUNT_ICON_MAP = {
  landmark: Landmark,
  building: Building2,
  banknote: Banknote,
  smartphone: Smartphone,
};

/**
 * Horizontal cards showing user's bank accounts, UPI wallets, and cash balances.
 */
export default function AccountsSection({
  accounts,
  selectedAccountId,
  onSelectAccount,
  onPressManage,
}) {
  const [revealedAccounts, setRevealedAccounts] = useState({});

  const toggleAccountVisibility = (accountId) => {
    setRevealedAccounts((prev) => ({
      ...prev,
      [accountId]: !prev[accountId],
    }));
  };

  return (
    <View style={styles.section}>
      <View style={styles.headerRow}>
        <Text style={styles.sectionTitle}>My Accounts</Text>
        <Pressable
          onPress={onPressManage}
          accessibilityRole="button"
          style={({ pressed }) => [styles.seeAllBtn, pressed && styles.pressed]}>
          <Text style={styles.seeAllText}>Manage</Text>
          <ChevronRight size={15} color={COLORS.primary} strokeWidth={2.2} />
        </Pressable>
      </View>

      {accounts.length === 0 ? (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyTitle}>No accounts added yet</Text>
          <Text style={styles.emptySubtitle}>
            You can add Savings, Current, Cash, or UPI wallets anytime from Accounts.
          </Text>
        </View>
      ) : (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}>
          {accounts.map((account) => {
            const IconComponent = ACCOUNT_ICON_MAP[account.icon] || Landmark;
            const isSelected = selectedAccountId === account.id;
            const accountTypeLabel = account.accountType || account.type || 'Account';
            const isWallet =
              account.icon === 'banknote' ||
              account.icon === 'smartphone' ||
              accountTypeLabel.includes('Wallet');

            const isAccountHidden = !revealedAccounts[account.id];

            return (
              <Pressable
                key={account.id}
                onPress={() => onSelectAccount(account)}
                accessibilityRole="button"
                style={({ pressed }) => [
                  styles.accountCard,
                  isSelected && styles.accountCardSelected,
                  pressed && styles.pressed,
                ]}>
                <View style={styles.cardTopRow}>
                  <View style={[styles.iconBadge, isWallet && styles.walletIconBadge]}>
                    <IconComponent
                      size={18}
                      color={isWallet ? COLORS.primaryDark : COLORS.primary}
                      strokeWidth={2.1}
                    />
                  </View>
                  <Text style={styles.accountType}>{isWallet ? 'Wallet' : 'Bank'}</Text>
                </View>

                <Text style={styles.accountName} numberOfLines={1}>
                  {account.name}
                </Text>
                <Text style={styles.accountSubtitle} numberOfLines={1}>
                  {accountTypeLabel}
                </Text>

                <View style={styles.balanceRow}>
                  <Text
                    style={styles.accountBalance}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.75}>
                    {formatINR(account.balance, { hidden: isAccountHidden })}
                  </Text>
                  <Pressable
                    onPress={() => toggleAccountVisibility(account.id)}
                    hitSlop={8}
                    accessibilityRole="button"
                    accessibilityLabel={isAccountHidden ? `Show ${account.name} balance` : `Hide ${account.name} balance`}
                    style={({ pressed }) => [styles.eyeBtn, pressed && styles.pressed]}>
                    {isAccountHidden ? (
                      <EyeOff size={15} color={COLORS.textMuted} strokeWidth={2} />
                    ) : (
                      <Eye size={15} color={COLORS.primaryDark} strokeWidth={2} />
                    )}
                  </Pressable>
                </View>
              </Pressable>
            );
          })}
        </ScrollView>
      )}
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
  sectionTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: COLORS.textPrimary,
    letterSpacing: -0.2,
  },
  seeAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingVertical: 2,
  },
  seeAllText: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.primary,
  },
  emptyCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    padding: SPACING.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 4,
    ...SHADOWS.card,
  },
  emptyTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  emptySubtitle: {
    fontSize: 12,
    color: COLORS.textMuted,
    lineHeight: 18,
  },
  scrollContent: {
    gap: SPACING.md,
    paddingRight: SPACING.xs,
  },
  accountCard: {
    width: 158,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    padding: SPACING.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...SHADOWS.card,
  },
  accountCardSelected: {
    borderColor: COLORS.primary,
    backgroundColor: COLORS.surfaceTint,
  },
  cardTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: SPACING.md,
  },
  iconBadge: {
    width: 36,
    height: 36,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  walletIconBadge: {
    backgroundColor: COLORS.primarySoft,
  },
  accountType: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.textMuted,
    backgroundColor: COLORS.surfaceMuted,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADIUS.pill,
  },
  accountName: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginBottom: 2,
  },
  accountSubtitle: {
    fontSize: 12,
    color: COLORS.textMuted,
    marginBottom: SPACING.md,
  },
  balanceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  accountBalance: {
    flex: 1,
    fontSize: 17,
    fontWeight: '800',
    color: COLORS.primaryDark,
    letterSpacing: -0.3,
  },
  eyeBtn: {
    padding: 4,
    borderRadius: RADIUS.pill,
  },
  pressed: {
    opacity: 0.85,
    transform: [{ scale: 0.98 }],
  },
});
