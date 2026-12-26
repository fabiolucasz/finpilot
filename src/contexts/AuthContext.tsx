import React, { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import * as SecureStore from 'expo-secure-store';
import * as AuthSession from 'expo-auth-session';
import * as WebBrowser from 'expo-web-browser';
import { Platform } from 'react-native';

if (Platform.OS !== 'web') WebBrowser.maybeCompleteAuthSession();
import api from '../api/client';
import { ensureFirebaseUserProfile } from '../firebase/firestore';

const SecureStoreWeb = {
  getItemAsync: async (key: string) =>
    Platform.OS === 'web' ? localStorage.getItem(key) : SecureStore.getItemAsync(key),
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
      void import('@react-native-firebase/auth').then(({ getAuth, onAuthStateChanged }) => {
        if (!mounted) return;
        unsubscribe = onAuthStateChanged(getAuth(), async (firebaseUser: any) => {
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
      });
    }

    return () => {
      mounted = false;
      unsubscribe();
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
    const { getAuth, signInWithEmailAndPassword } = await import('@react-native-firebase/auth');
    const credential = await signInWithEmailAndPassword(getAuth(), email.trim().toLowerCase(), password);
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
    const { getAuth, createUserWithEmailAndPassword, updateProfile } =
      await import('@react-native-firebase/auth');
    const credential = await createUserWithEmailAndPassword(
      getAuth(),
      email.trim().toLowerCase(),
      password,
    );
    await updateProfile(credential.user, { displayName: fullName.trim() });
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
    const { getAuth, sendPasswordResetEmail } = await import('@react-native-firebase/auth');
    await sendPasswordResetEmail(getAuth(), email.trim().toLowerCase());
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

    const {
      GoogleAuthProvider,
      getAuth,
      signInWithCredential,
    } = await import('@react-native-firebase/auth');
    const firebaseWebClientId = process.env.EXPO_PUBLIC_FIREBASE_GOOGLE_WEB_CLIENT_ID || '';
    if (!firebaseWebClientId) {
      throw new Error('Configure EXPO_PUBLIC_FIREBASE_GOOGLE_WEB_CLIENT_ID com o OAuth Web Client ID do projeto Firebase.');
    }

    let idToken: string | null | undefined;
    if (Platform.OS === 'android') {
      const { GoogleSignin } = await import('@react-native-google-signin/google-signin');
      GoogleSignin.configure({ webClientId: firebaseWebClientId });
      await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
      const result = await GoogleSignin.signIn();
      if (result.type !== 'success') throw new Error('Login com Google cancelado');
      idToken = result.data.idToken;
    } else {
      const discovery = {
        authorizationEndpoint: 'https://accounts.google.com/o/oauth2/v2/auth',
        tokenEndpoint: 'https://oauth2.googleapis.com/token',
      };
      const redirectUri = AuthSession.makeRedirectUri({ scheme: 'finpilot' });
      const request = new AuthSession.AuthRequest({
        clientId: firebaseWebClientId,
        redirectUri,
        scopes: ['openid', 'email', 'profile'],
        responseType: 'id_token',
        usePKCE: false,
        extraParams: { nonce: Math.random().toString(36).substring(2) },
      });
      const result = await request.promptAsync(discovery);
      if (result.type !== 'success') throw new Error('Login com Google cancelado');
      idToken = result.params?.id_token;
    }
    if (!idToken) throw new Error('Nenhum id_token recebido do Google');

    const credential = await signInWithCredential(getAuth(), GoogleAuthProvider.credential(idToken));
    await setNativeUser(credential.user);
  };

  const logout = async () => {
    if (Platform.OS === 'web') {
      await SecureStoreWeb.deleteItemAsync('access_token');
      await SecureStoreWeb.deleteItemAsync('refresh_token');
      await SecureStoreWeb.deleteItemAsync('user');
      setState({ ...emptyState, loading: false });
      return;
    }
    const { getAuth, signOut } = await import('@react-native-firebase/auth');
    await signOut(getAuth());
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
