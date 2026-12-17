import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { RotateCcw, X } from 'lucide-react-native';

import { COLORS, RADIUS, SHADOWS, SPACING } from '@/constants/dashboardTheme';

/**
 * Floating 30-second Undo bar displaying the last transaction/action message,
 * countdown progress bar, Undo button, and dismiss button.
 */
export default function ActionToast({
  visible,
  message = '',
  durationMs = 30000,
  createdAt = 0,
  undoing = false,
  onUndo,
  onDismiss,
}) {
  const [remainingSec, setRemainingSec] = useState(Math.ceil(durationMs / 1000));

  useEffect(() => {
    if (!visible) return undefined;

    const updateRemaining = () => {
      const elapsed = Date.now() - createdAt;
      const leftMs = Math.max(0, durationMs - elapsed);
      setRemainingSec(Math.ceil(leftMs / 1000));
    };

    updateRemaining();
    const interval = setInterval(updateRemaining, 500);
    return () => clearInterval(interval);
  }, [visible, createdAt, durationMs]);

  if (!visible || !message) return null;

  const progressPct = Math.max(
    0,
    Math.min(100, (remainingSec / (durationMs / 1000)) * 100)
  );

  return (
    <View style={styles.wrapper} pointerEvents="box-none">
      <View style={styles.card}>
        <View style={styles.row}>
          <View style={styles.textCol}>
            <Text style={styles.message} numberOfLines={2}>
              {message}
            </Text>
            <Text style={styles.timerText}>Undo available for {remainingSec}s</Text>
          </View>

          <View style={styles.actionsRow}>
            <Pressable
              onPress={onUndo}
              disabled={undoing}
              accessibilityRole="button"
              accessibilityLabel="Undo last action"
              style={({ pressed }) => [
                styles.undoButton,
                pressed && styles.pressed,
                undoing && styles.disabled,
              ]}>
              {undoing ? (
                <ActivityIndicator size="small" color={COLORS.primaryDark} />
              ) : (
                <RotateCcw size={13} color={COLORS.primaryDark} strokeWidth={2.5} />
              )}
              <Text style={styles.undoText}>{undoing ? 'Undoing' : 'Undo'}</Text>
            </Pressable>

            <Pressable
              onPress={onDismiss}
              disabled={undoing}
              accessibilityRole="button"
              accessibilityLabel="Dismiss"
              style={({ pressed }) => [styles.closeBtn, pressed && styles.pressed]}>
              <X size={15} color="rgba(255,255,255,0.75)" strokeWidth={2.2} />
            </Pressable>
          </View>
        </View>

        <View style={styles.progressTrack}>
          <View style={[styles.progressFill, { width: `${progressPct}%` }]} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    bottom: 84,
    left: SPACING.md,
    right: SPACING.md,
    alignItems: 'center',
    zIndex: 999,
  },
  card: {
    width: '100%',
    maxWidth: 520,
    backgroundColor: COLORS.primaryDeep,
    borderRadius: RADIUS.lg,
    overflow: 'hidden',
    ...SHADOWS.hero,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: SPACING.md,
    paddingHorizontal: SPACING.md,
    gap: SPACING.sm,
  },
  textCol: {
    flex: 1,
    gap: 2,
  },
  message: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textOnPrimary,
    lineHeight: 18,
  },
  timerText: {
    fontSize: 11,
    color: 'rgba(187, 247, 208, 0.85)',
    fontWeight: '500',
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  undoButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.primaryLight,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: RADIUS.pill,
  },
  undoText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.primaryDark,
  },
  closeBtn: {
    width: 28,
    height: 28,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.1)',
  },
  progressTrack: {
    height: 3,
    width: '100%',
    backgroundColor: 'rgba(255,255,255,0.15)',
  },
  progressFill: {
    height: '100%',
    backgroundColor: COLORS.primarySoft,
  },
  pressed: {
    opacity: 0.8,
  },
  disabled: {
    opacity: 0.65,
  },
});
