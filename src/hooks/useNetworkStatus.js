import { useCallback, useEffect, useRef, useState } from 'react';

const SLOW_THRESHOLD_MS = 3500;
const CHECK_INTERVAL_MS = 15000;
const PING_URL = 'https://clients3.google.com/generate_204';

/**
 * Tracks network connectivity and slow-loading states without requiring extra native modules.
 * Automatically invokes onReconnect when connectivity returns after being offline.
 */
export default function useNetworkStatus({ isLoading = false, onReconnect = null } = {}) {
  const [isOffline, setIsOffline] = useState(false);
  const [isSlow, setIsSlow] = useState(false);
  const wasOfflineRef = useRef(false);

  const checkConnection = useCallback(async () => {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 5000);
    const startedAt = Date.now();
    try {
      await fetch(PING_URL, { method: 'HEAD', cache: 'no-store', signal: controller.signal });
      const elapsed = Date.now() - startedAt;
      setIsOffline(false);
      setIsSlow(elapsed > SLOW_THRESHOLD_MS);
      if (wasOfflineRef.current) {
        wasOfflineRef.current = false;
        onReconnect?.();
      }
      return true;
    } catch {
      wasOfflineRef.current = true;
      setIsOffline(true);
      setIsSlow(false);
      return false;
    } finally {
      clearTimeout(timeoutId);
    }
  }, [onReconnect]);

  useEffect(() => {
    checkConnection();
    const interval = setInterval(checkConnection, CHECK_INTERVAL_MS);
    return () => clearInterval(interval);
  }, [checkConnection]);

  useEffect(() => {
    if (!isLoading) {
      setIsSlow(false);
      return undefined;
    }
    const timer = setTimeout(() => {
      if (!isOffline) setIsSlow(true);
    }, SLOW_THRESHOLD_MS);
    return () => clearTimeout(timer);
  }, [isLoading, isOffline]);

  return { isOffline, isSlow, retryConnection: checkConnection };
}
