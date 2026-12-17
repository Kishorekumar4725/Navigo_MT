import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  reload,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
} from 'firebase/auth';

import { auth } from '@/config/firebase';
import {
  completeUserOnboarding,
  createUserOnboardingDoc,
  ensureExistingUserOnboarding,
  getUserOnboardingStatus,
} from '@/services/firestoreService';

const AuthContext = createContext(null);

/**
 * Maps Firebase Auth error codes to concise, user-friendly messages.
 */
export function getAuthErrorMessage(error) {
  const code = error?.code || '';
  switch (code) {
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/user-disabled':
      return 'This account has been disabled.';
    case 'auth/user-not-found':
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
      return 'Invalid email or password. Please try again.';
    case 'auth/email-already-in-use':
      return 'An account with this email already exists.';
    case 'auth/weak-password':
      return 'Password should be at least 6 characters.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a moment and try again.';
    case 'auth/network-request-failed':
      return 'Network error. Check your internet connection.';
    default:
      return error?.message || 'Authentication failed. Please try again.';
  }
}

/**
 * Provides Firebase authentication state, Email/Password actions,
 * and Firestore-backed first-time onboarding status.
 */
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [isVerified, setIsVerified] = useState(false);
  const [onboardingCompleted, setOnboardingCompleted] = useState(null);
  const [initializing, setInitializing] = useState(true);

  const isSigningUpRef = useRef(false);
  const isLoggingInRef = useRef(false);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (!firebaseUser) {
        setUser(null);
        setIsVerified(false);
        setOnboardingCompleted(null);
        setInitializing(false);
        return;
      }

      if (isSigningUpRef.current || isLoggingInRef.current) {
        return;
      }

      setUser(firebaseUser);
      setIsVerified(Boolean(firebaseUser.emailVerified));

      try {
        const completed = await getUserOnboardingStatus(firebaseUser.uid);
        setOnboardingCompleted(completed);
      } catch {
        // Default safely to Dashboard on transient read errors for existing sessions
        setOnboardingCompleted(true);
      } finally {
        setInitializing(false);
      }
    });

    return unsubscribe;
  }, []);

  const login = async (email, password) => {
    isLoggingInRef.current = true;
    try {
      const credential = await signInWithEmailAndPassword(auth, email.trim(), password);
      const currentUser = credential.user;

      let completed = true;
      try {
        completed = await ensureExistingUserOnboarding(currentUser.uid, {
          name: currentUser.displayName || '',
          email: currentUser.email || email.trim(),
        });
      } catch {
        completed = true;
      }

      setUser(currentUser);
      setIsVerified(Boolean(currentUser.emailVerified));
      setOnboardingCompleted(completed);
      setInitializing(false);
      return currentUser;
    } finally {
      isLoggingInRef.current = false;
    }
  };

  const register = async ({ name, email, password }) => {
    isSigningUpRef.current = true;
    try {
      const trimmedName = name ? name.trim() : '';
      const trimmedEmail = email.trim();
      const credential = await createUserWithEmailAndPassword(auth, trimmedEmail, password);

      if (trimmedName) {
        await updateProfile(credential.user, { displayName: trimmedName });
      }

      await reload(credential.user);
      const currentUser = auth.currentUser || credential.user;

      await createUserOnboardingDoc(currentUser.uid, {
        name: trimmedName || currentUser.displayName || '',
        email: trimmedEmail,
      });

      setUser(currentUser);
      setIsVerified(Boolean(currentUser?.emailVerified));
      setOnboardingCompleted(false);
      setInitializing(false);
      return currentUser;
    } finally {
      isSigningUpRef.current = false;
    }
  };

  const completeOnboarding = async ({ accounts = [], tasks = [] } = {}) => {
    if (!auth.currentUser) {
      throw new Error('No authenticated user found.');
    }
    await completeUserOnboarding(auth.currentUser.uid, { accounts, tasks });
    setOnboardingCompleted(true);
  };

  const resendVerification = async () => {
    if (!auth.currentUser) {
      throw new Error('No active user session found.');
    }
    await sendEmailVerification(auth.currentUser);
  };

  const refreshVerificationStatus = async () => {
    if (!auth.currentUser) return false;
    await reload(auth.currentUser);
    const verified = Boolean(auth.currentUser?.emailVerified);
    setUser(auth.currentUser);
    setIsVerified(verified);
    return verified;
  };

  const resetPassword = async (email) => {
    await sendPasswordResetEmail(auth, email.trim());
  };

  const logout = async () => {
    await signOut(auth);
    setUser(null);
    setIsVerified(false);
    setOnboardingCompleted(null);
  };

  const value = {
    user,
    initializing,
    isVerified,
    onboardingCompleted,
    login,
    register,
    completeOnboarding,
    resendVerification,
    refreshVerificationStatus,
    resetPassword,
    logout,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used inside an AuthProvider');
  }
  return context;
}
