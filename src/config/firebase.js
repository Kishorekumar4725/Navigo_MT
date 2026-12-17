import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getApp, getApps, initializeApp } from 'firebase/app';
import * as FirebaseAuth from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: 'AIzaSyCdIm54FvdUV9xQqdSvDEIkrVOHrmYz4Ug',
  authDomain: 'navigo-mt.firebaseapp.com',
  projectId: 'navigo-mt',
  storageBucket: 'navigo-mt.firebasestorage.app',
  messagingSenderId: '21785075218',
  appId: '1:21785075218:web:6b78d0faa5a34dce3f82cb',
};

// Initialize Firebase safely across Fast Refresh reloads
const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();

function createAuthInstance() {
  if (Platform.OS === 'web') {
    return FirebaseAuth.getAuth(app);
  }

  try {
    if (typeof FirebaseAuth.getReactNativePersistence === 'function') {
      return FirebaseAuth.initializeAuth(app, {
        persistence: FirebaseAuth.getReactNativePersistence(AsyncStorage),
      });
    }
    return FirebaseAuth.getAuth(app);
  } catch {
    return FirebaseAuth.getAuth(app);
  }
}

const auth = createAuthInstance();
const db = getFirestore(app);

export { app, auth, db };
