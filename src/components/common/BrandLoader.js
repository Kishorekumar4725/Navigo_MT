import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { RefreshCw, WifiOff } from 'lucide-react-native';

import { COLORS, RADIUS, SHADOWS, SPACING } from '@/constants/dashboardTheme';

const LOGO_SOURCE = require('../../../assets/logoicon/Navigo_MT Growth Navigation Logo.png');

/**
 * Branded Navigo_MT loading indicator with smooth pulse animation,
 * slow-connection feedback, and offline retry state.
 */
export default function BrandLoader({
  message = 'Loading...',
  isSlow = false,
  isOffline = false,
  onRetry = null,
  fullScreen = true,
}) {
  const pulse = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (isOffline) {
      pulse.setValue(1);
      return undefined;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 1.08,
          duration: 750,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(pulse, {
          toValue: 0.96,
          duration: 750,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [isOffline, pulse]);

  const displayMessage = isOffline
    ? 'No internet connection'
    : isSlow
      ? 'Slow internet connection. Please wait...'
      : message;

  return (
    <View style={[styles.container, fullScreen && styles.fullScreen]}>
      <Animated.View style={[styles.logoWrap, { transform: [{ scale: pulse }] }]}>
        {isOffline ? (
          <View style={styles.offlineIconBox}>
            <WifiOff size={32} color={COLORS.expense} strokeWidth={2.2} />
          </View>
        ) : (
          <Image source={LOGO_SOURCE} style={styles.logo} resizeMode="contain" />
        )}
      </Animated.View>

      <Text style={[styles.message, isOffline && styles.offlineText]}>{displayMessage}</Text>

      {isOffline && onRetry && (
        <Pressable
          onPress={onRetry}
          accessibilityRole="button"
          style={({ pressed }) => [styles.retryBtn, pressed && styles.pressed]}>
          <RefreshCw size={15} color={COLORS.textOnPrimary} strokeWidth={2.2} />
          <Text style={styles.retryText}>Retry</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: SPACING.xl,
    gap: SPACING.md,
  },
  fullScreen: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  logoWrap: {
    width: 76,
    height: 76,
    borderRadius: RADIUS.xl,
    backgroundColor: COLORS.surface,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
    ...SHADOWS.card,
  },
  logo: {
    width: 54,
    height: 54,
    borderRadius: RADIUS.md,
  },
  offlineIconBox: {
    width: 54,
    height: 54,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.expenseBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  message: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textSecondary,
    textAlign: 'center',
  },
  offlineText: {
    color: COLORS.expense,
    fontWeight: '700',
  },
  retryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.primary,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: RADIUS.pill,
  },
  retryText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textOnPrimary,
  },
  pressed: {
    opacity: 0.85,
  },
});
