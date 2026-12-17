import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';

import ActionToast from '@/components/common/ActionToast';

const UNDO_TIMEOUT_MS = 30000;

const ToastContext = createContext(null);

/**
 * Global Undo controller: hidden by default; when an action occurs,
 * displays the last transaction/action message + Undo button for 30 seconds.
 */
export function ToastProvider({ children }) {
  const [state, setState] = useState({
    visible: false,
    message: '',
    onUndo: null,
    createdAt: 0,
    undoing: false,
  });

  const timerRef = useRef(null);

  const clearUndo = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setState({
      visible: false,
      message: '',
      onUndo: null,
      createdAt: 0,
      undoing: false,
    });
  }, []);

  const registerUndo = useCallback((undoFn, message = 'Action completed') => {
    if (typeof undoFn !== 'function') return;

    if (timerRef.current) {
      clearTimeout(timerRef.current);
    }

    setState({
      visible: true,
      message,
      onUndo: undoFn,
      createdAt: Date.now(),
      undoing: false,
    });

    timerRef.current = setTimeout(() => {
      setState({
        visible: false,
        message: '',
        onUndo: null,
        createdAt: 0,
        undoing: false,
      });
      timerRef.current = null;
    }, UNDO_TIMEOUT_MS);
  }, []);

  const showToast = useCallback(
    (message, options = {}) => {
      if (typeof options.onUndo === 'function') {
        registerUndo(options.onUndo, message);
      }
    },
    [registerUndo]
  );

  const handleUndo = useCallback(async () => {
    if (state.undoing || typeof state.onUndo !== 'function') return;

    const undoFn = state.onUndo;
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }

    setState((prev) => ({ ...prev, undoing: true }));
    try {
      await undoFn();
    } catch {
      // Ignore rollback errors and hide bar
    } finally {
      setState({
        visible: false,
        message: '',
        onUndo: null,
        createdAt: 0,
        undoing: false,
      });
    }
  }, [state.undoing, state.onUndo]);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  return (
    <ToastContext.Provider
      value={{
        showToast,
        registerUndo,
        clearUndo,
        dismissToast: clearUndo,
        hasUndo: state.visible,
      }}>
      {children}
      <ActionToast
        visible={state.visible}
        message={state.message}
        durationMs={UNDO_TIMEOUT_MS}
        createdAt={state.createdAt}
        undoing={state.undoing}
        onUndo={handleUndo}
        onDismiss={clearUndo}
      />
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error('useToast must be used within a ToastProvider');
  }
  return ctx;
}
