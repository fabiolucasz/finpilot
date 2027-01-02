// src/contexts/AuthContext.tsx
import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import api from '../api/client';
import { ensureFirebaseUserProfile } from '../firebase/firestore';

const SecureStoreWeb = {
  getItemAsync: async (key: string) => {
    if (Platform.OS === 'web') return localStorage.getItem(key);
    return SecureStore.getItemAsync(key);
  },
  setItemAsync: async (key: string, value: string) => {
    if (Platform.OS === 'web') localStorage.setItem(key, value);
    else await SecureStore.setItemAsync(key, value);
  },
  deleteItemAsync: async (key: string) => {
    if (Platform.OS === 'web') localStorage.removeItem(key);
    else await SecureStore.deleteItemAsync(key);
  },
};

type AuthState = {
  accessToken: string | null;
  refreshToken: string | null;
  user: any | null;
  loading: boolean;
};

type AuthContextProps = {
  state: AuthState;
  login: (email: string, password: string) => Promise<void>;
  register: (fullName: string, email: string, password: string) => Promise<void>;
  loginWithGoogle: () => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshAccessToken: () => Promise<void>;
};

const emptyState: AuthState = {
  accessToken: null,
  refreshToken: null,
  user: null,
  loading: true,
};

const AuthContext = createContext<AuthContextProps | undefined>(undefined);

/* eslint-disable @typescript-eslint/no-var-requires */
const getAuthInstance = () => {
  try {
    const authModule = require('@react-native-firebase/auth');
    const fn = typeof authModule === 'function' ? authModule : (authModule.default || authModule.auth);
    if (typeof fn === 'function') {
      return fn();
    }
    return authModule;
  } catch (e) {
    console.error('Failed to get auth instance:', e);
    return null;
  }
};

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [state, setState] = useState<AuthState>(emptyState);

  useEffect(() => {
    let mounted = true;
    let unsubscribe = () => {};

    if (Platform.OS === 'web') {
      const loadWebSession = async () => {
        const access = await SecureStoreWeb.getItemAsync('access_token');
        const refresh = await SecureStoreWeb.getItemAsync('refresh_token');
        const userStr = await SecureStoreWeb.getItemAsync('user');
        if (mounted) {
          setState({
            accessToken: access,
            refreshToken: refresh,
            user: userStr ? JSON.parse(userStr) : null,
            loading: false,
          });
        }
      };
      void loadWebSession();
    } else {
      try {
        const authInstance = getAuthInstance();
        if (!authInstance || typeof authInstance.onAuthStateChanged !== 'function') {
          setState({ ...emptyState, loading: false });
        } else {
          unsubscribe = authInstance.onAuthStateChanged(async (firebaseUser: any) => {
            if (!firebaseUser) {
              if (mounted) setState({ ...emptyState, loading: false });
              return;
            }
            try {
              const user = await ensureFirebaseUserProfile(firebaseUser);
              if (mounted) setState({ accessToken: null, refreshToken: null, user, loading: false });
            } catch (error) {
              console.error('Firebase profile load error:', error);
              if (mounted) {
                setState({
                  accessToken: null,
                  refreshToken: null,
                  user: {
                    id: firebaseUser.uid,
                    email: firebaseUser.email,
                    full_name: firebaseUser.displayName || firebaseUser.email,
                    is_active: true,
                    is_verified: firebaseUser.emailVerified,
                  },
                  loading: false,
                });
              }
            }
          });
        }
      } catch (e) {
        console.error('Auth state change error:', e);
        if (mounted) setState({ ...emptyState, loading: false });
      }
    }

    return () => {
      mounted = false;
      if (typeof unsubscribe === 'function') unsubscribe();
    };
  }, []);

  const persistWebSession = async (session: any) => {
    await SecureStoreWeb.setItemAsync('access_token', session.access_token);
    await SecureStoreWeb.setItemAsync('refresh_token', session.refresh_token);
    await SecureStoreWeb.setItemAsync('user', JSON.stringify(session.user));
    setState({
      accessToken: session.access_token,
      refreshToken: session.refresh_token,
      user: session.user,
      loading: false,
    });
  };

  const setNativeUser = async (firebaseUser: any) => {
    const user = await ensureFirebaseUserProfile(firebaseUser);
    setState({ accessToken: null, refreshToken: null, user, loading: false });
  };

  const login = async (email: string, password: string) => {
    if (Platform.OS === 'web') {
      const response = await api.post('/api/v1/auth/login', { email, password });
      await persistWebSession(response.data);
      return;
    }
    const authInstance = getAuthInstance();
    if (!authInstance) throw new Error('Auth não inicializado');
    const credential = await authInstance.signInWithEmailAndPassword(email.trim().toLowerCase(), password);
    await setNativeUser(credential.user);
  };

  const register = async (fullName: string, email: string, password: string) => {
    if (Platform.OS === 'web') {
      await api.post('/api/v1/auth/register', {
        email: email.trim().toLowerCase(),
        password,
        full_name: fullName.trim(),
      });
      return;
    }
    const authInstance = getAuthInstance();
    if (!authInstance) throw new Error('Auth não inicializado');
    const credential = await authInstance.createUserWithEmailAndPassword(
      email.trim().toLowerCase(),
      password,
    );
    if (credential.user?.updateProfile) {
      await credential.user.updateProfile({ displayName: fullName.trim() });
    }
    const user = await ensureFirebaseUserProfile({
      ...credential.user,
      displayName: fullName.trim(),
    });
    setState({ accessToken: null, refreshToken: null, user, loading: false });
  };

  const resetPassword = async (email: string) => {
    if (Platform.OS === 'web') {
      throw new Error('A redefinição de senha estará disponível na versão web após migrar o login para o Firebase.');
    }
    const authInstance = getAuthInstance();
    if (!authInstance) throw new Error('Auth não inicializado');
    await authInstance.sendPasswordResetEmail(email.trim().toLowerCase());
  };

  const loginWithGoogle = async () => {
    if (Platform.OS === 'web') {
      const clientId = process.env.EXPO_PUBLIC_GOOGLE_CLIENT_ID || '';
      const redirectUri = window.location.origin;
      const authUrl = new URL('https://accounts.google.com/o/oauth2/v2/auth');
      authUrl.searchParams.set('client_id', clientId);
      authUrl.searchParams.set('redirect_uri', redirectUri);
      authUrl.searchParams.set('response_type', 'id_token');
      authUrl.searchParams.set('scope', 'openid email profile');
      authUrl.searchParams.set('nonce', Math.random().toString(36).substring(2));
      const popup = window.open(authUrl.toString(), 'google-auth', 'width=500,height=600');

      return new Promise<void>((resolve, reject) => {
        const timer = setInterval(() => {
          if (!popup || popup.closed) {
            clearInterval(timer);
            reject(new Error('Janela de login fechada'));
            return;
          }
          try {
            if (popup.location.href.includes(redirectUri)) {
              clearInterval(timer);
              const url = new URL(popup.location.href);
              const idToken = url.hash.substring(1).split('&')
                .find((part) => part.startsWith('id_token='))?.split('=')[1];
              popup.close();
              if (!idToken) {
                reject(new Error('Token do Google não recebido'));
                return;
              }
              api.post('/api/v1/auth/google', { id_token: decodeURIComponent(idToken) })
                .then((response) => persistWebSession(response.data))
                .then(resolve)
                .catch(reject);
            }
          } catch {
            // Ignore cross-origin access until Google redirects back.
          }
        }, 500);
      });
    }

    const authModule = require('@react-native-firebase/auth');
    const authInstance = getAuthInstance();
    if (!authInstance) throw new Error('Auth não inicializado');

    const firebaseWebClientId = process.env.EXPO_PUBLIC_FIREBASE_GOOGLE_WEB_CLIENT_ID || '';
    if (!firebaseWebClientId) {
      throw new Error('Configure EXPO_PUBLIC_FIREBASE_GOOGLE_WEB_CLIENT_ID com o OAuth Web Client ID do projeto Firebase.');
    }

    const { GoogleSignin } = await import('@react-native-google-signin/google-signin');
    GoogleSignin.configure({ webClientId: firebaseWebClientId });
    await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
    const result = await GoogleSignin.signIn();
    if (result.type !== 'success') throw new Error('Login com Google cancelado');
    const idToken = result.data.idToken;

    if (!idToken) throw new Error('Nenhum id_token recebido do Google');

    const GoogleAuthProvider = authModule.GoogleAuthProvider || authModule.default?.GoogleAuthProvider;
    const credential = GoogleAuthProvider.credential(idToken);
    const authResult = await authInstance.signInWithCredential(credential);
    await setNativeUser(authResult.user);
  };

  const logout = async () => {
    if (Platform.OS === 'web') {
      await SecureStoreWeb.deleteItemAsync('access_token');
      await SecureStoreWeb.deleteItemAsync('refresh_token');
      await SecureStoreWeb.deleteItemAsync('user');
      setState({ ...emptyState, loading: false });
      return;
    }
    const authInstance = getAuthInstance();
    if (!authInstance) throw new Error('Auth não inicializado');
    await authInstance.signOut();
  };

  const refreshAccessToken = async () => {
    if (Platform.OS !== 'web') return;
    const refresh = await SecureStoreWeb.getItemAsync('refresh_token');
    if (!refresh) throw new Error('Nenhum token de renovação disponível');
    const response = await api.post('/api/v1/auth/refresh', { refresh_token: refresh });
    await persistWebSession(response.data);
  };

  return (
    <AuthContext.Provider
      value={{ state, login, register, loginWithGoogle, resetPassword, logout, refreshAccessToken }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
};
