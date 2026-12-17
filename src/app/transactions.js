import React from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { COLORS } from '@/constants/dashboardTheme';
import { useAuth } from '@/context/AuthContext';
import AuthScreen from '@/screens/AuthScreen';
import FirstTimeSetupScreen from '@/screens/FirstTimeSetupScreen';
import TransactionsScreen from '@/screens/TransactionsScreen';

export default function TransactionsRoute() {
  const { user, onboardingCompleted, initializing } = useAuth();

  if (initializing || (user && onboardingCompleted === null)) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={COLORS.primary} />
      </View>
    );
  }

  if (!user) {
    return <AuthScreen />;
  }

  if (onboardingCompleted === false) {
    return <FirstTimeSetupScreen />;
  }

  return <TransactionsScreen />;
}

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    backgroundColor: COLORS.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
