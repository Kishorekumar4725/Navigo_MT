import React from 'react';

import BrandLoader from '@/components/common/BrandLoader';
import { useAuth } from '@/context/AuthContext';
import useNetworkStatus from '@/hooks/useNetworkStatus';
import AuthScreen from '@/screens/AuthScreen';
import DashboardScreen from '@/screens/DashboardScreen';
import FirstTimeSetupScreen from '@/screens/FirstTimeSetupScreen';

export default function HomeRoute() {
  const { user, onboardingCompleted, initializing } = useAuth();
  const isLoading = initializing || (user && onboardingCompleted === null);
  const { isOffline, isSlow, retryConnection } = useNetworkStatus({ isLoading });

  if (isLoading) {
    return (
      <BrandLoader
        message="Starting Navigo_MT..."
        isSlow={isSlow}
        isOffline={isOffline}
        onRetry={retryConnection}
      />
    );
  }

  if (!user) {
    return <AuthScreen />;
  }

  if (onboardingCompleted === false) {
    return <FirstTimeSetupScreen />;
  }

  return <DashboardScreen />;
}
