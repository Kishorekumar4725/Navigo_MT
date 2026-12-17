/**
 * Navigo_MT light theme design tokens (clean minimal white + emerald green).
 */
import { Platform } from 'react-native';

export const COLORS = {
  // Surfaces
  background: '#F5F9F6',
  surface: '#FFFFFF',
  surfaceMuted: '#F0F7F2',
  surfaceTint: '#ECFDF5',

  // Primary Greens
  primary: '#16A34A',
  primaryDark: '#14532D',
  primaryDeep: '#0F3D24',
  primaryLight: '#DCFCE7',
  primarySoft: '#BBF7D0',
  primaryBorder: '#A7F3D0',

  // Text
  textPrimary: '#0F172A',
  textSecondary: '#475569',
  textMuted: '#64748B',
  textOnPrimary: '#FFFFFF',

  // Borders & Dividers
  border: '#E5EFE8',
  borderStrong: '#D1E3D7',

  // Semantic
  income: '#15803D',
  incomeBg: '#DCFCE7',
  expense: '#DC2626',
  expenseBg: '#FEE2E2',
  transfer: '#0D9488',
  transferBg: '#CCFBF1',
  warning: '#D97706',
  warningBg: '#FEF3C7',

  // Overlay
  overlay: 'rgba(15, 23, 42, 0.45)',
};

export const SPACING = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
};

export const RADIUS = {
  sm: 10,
  md: 14,
  lg: 18,
  xl: 24,
  pill: 999,
};

export const SHADOWS = {
  card: Platform.select({
    ios: {
      shadowColor: '#0F3D24',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.06,
      shadowRadius: 12,
    },
    android: {
      elevation: 2,
    },
    web: {
      boxShadow: '0 4px 16px rgba(15, 61, 36, 0.06)',
    },
  }),
  hero: Platform.select({
    ios: {
      shadowColor: '#14532D',
      shadowOffset: { width: 0, height: 10 },
      shadowOpacity: 0.2,
      shadowRadius: 20,
    },
    android: {
      elevation: 6,
    },
    web: {
      boxShadow: '0 12px 28px rgba(20, 83, 45, 0.22)',
    },
  }),
};
