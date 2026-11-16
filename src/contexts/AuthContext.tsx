// src/contexts/AuthContext.tsx
import React, { createContext, useContext, useState, ReactNode, useEffect } from 'react';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import * as WebBrowser from 'expo-web-browser';
import * as AuthSession from 'expo-auth-session';
import api from '../api/client';

// Initialize WebBrowser for mobile only
if (Platform.OS !== 'web') {
  WebBrowser.maybeCompleteAuthSession();
}

// Fallback for web
const SecureStoreWeb = {
  getItemAsync: async (key: string) => {
    if (Platform.OS === 'web') {
      return localStorage.getItem(key);
    }
    return SecureStore.getItemAsync(key);
  },
  setItemAsync: async (key: string, value: string) => {
    if (Platform.OS === 'web') {
      localStorage.setItem(key, value);
      return;
    }
    return SecureStore.setItemAsync(key, value);
  },
  deleteItemAsync: async (key: string) => {
    if (Platform.OS === 'web') {
      localStorage.removeItem(key);
      return;
    }
    return SecureStore.deleteItemAsync(key);
  },
};

type AuthState = {
  accessToken: string | null;
  refreshToken: string | null;
  user: any | null; // TODO: define proper user type
  loading: boolean;
};

type AuthContextProps = {
  state: AuthState;
  login: (email: string, password: string) => Promise<void>;
  loginWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
  refreshAccessToken: () => Promise<void>;
};

const AuthContext = createContext<AuthContextProps | undefined>(undefined);

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [state, setState] = useState<AuthState>({
    accessToken: null,
    refreshToken: null,
    user: null,
    loading: true,
  });

  // Load tokens from secure store on mount
  useEffect(() => {
    const loadTokens = async () => {
      const access = await SecureStoreWeb.getItemAsync('access_token');
      const refresh = await SecureStoreWeb.getItemAsync('refresh_token');
      const userStr = await SecureStoreWeb.getItemAsync('user');
      setState({
        accessToken: access,
        refreshToken: refresh,
        user: userStr ? JSON.parse(userStr) : null,
        loading: false,
      });
    };
    loadTokens();
  }, []);

  const login = async (email: string, password: string) => {
    const response = await api.post('/api/v1/auth/login', { email, password });
    const { access_token, refresh_token, user } = response.data;
    await SecureStoreWeb.setItemAsync('access_token', access_token);
    await SecureStoreWeb.setItemAsync('refresh_token', refresh_token);
    await SecureStoreWeb.setItemAsync('user', JSON.stringify(user));
    setState({ accessToken: access_token, refreshToken: refresh_token, user, loading: false });
  };

  const logout = async () => {
    await SecureStoreWeb.deleteItemAsync('access_token');
    await SecureStoreWeb.deleteItemAsync('refresh_token');
    await SecureStoreWeb.deleteItemAsync('user');
    setState({ accessToken: null, refreshToken: null, user: null, loading: false });
  };

  const refreshAccessToken = async () => {
    const refresh = await SecureStoreWeb.getItemAsync('refresh_token');
    if (!refresh) {
      throw new Error('No refresh token available');
    }

    const response = await api.post('/api/v1/auth/refresh', { refresh_token: refresh });
    const { access_token, refresh_token: newRefreshToken, user } = response.data;

    await SecureStoreWeb.setItemAsync('access_token', access_token);
    if (newRefreshToken) {
      await SecureStoreWeb.setItemAsync('refresh_token', newRefreshToken);
    }
    if (user) {
      await SecureStoreWeb.setItemAsync('user', JSON.stringify(user));
    }

    setState({
      accessToken: access_token,
      refreshToken: newRefreshToken || refresh,
      user: user || state.user,
      loading: false,
    });
  };

  const loginWithGoogle = async (): Promise<void> => {
    try {
      if (Platform.OS === 'web') {
        // Web: Use popup window for OAuth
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
          const checkPopup = setInterval(() => {
            if (!popup || popup.closed) {
              clearInterval(checkPopup);
              reject(new Error('Popup closed'));
              return;
            }
            try {
              if (popup && popup.location && popup.location.href.includes(redirectUri)) {
                clearInterval(checkPopup);
                const url = new URL(popup.location.href);
                const idToken = url.hash.substring(1).split('&').find((p) => p.startsWith('id_token='))?.split('=')[1];
                popup.close();
                if (idToken) {
                  api.post('/api/v1/auth/google', { id_token: idToken })
                    .then((response) => {
                      const { access_token, refresh_token, user } = response.data;
                      SecureStoreWeb.setItemAsync('access_token', access_token);
                      SecureStoreWeb.setItemAsync('refresh_token', refresh_token);
                      SecureStoreWeb.setItemAsync('user', JSON.stringify(user));
                      setState({ accessToken: access_token, refreshToken: refresh_token, user, loading: false });
                      resolve();
                    })
                    .catch(reject);
                } else {
                  reject(new Error('No id_token in response'));
                }
              }
            } catch (e) {
              // Cross-origin error, ignore
            }
          }, 500);
        });
      } else if (Platform.OS === 'android') {
        // Android: use the native Google sign-in flow; Android OAuth clients do not use redirect URIs.
        const { GoogleSignin } = await import('@react-native-google-signin/google-signin');
        const webClientId = process.env.EXPO_PUBLIC_GOOGLE_CLIENT_ID || '';
        if (!webClientId) {
          throw new Error('EXPO_PUBLIC_GOOGLE_CLIENT_ID (Web client ID) não está configurado');
        }

        GoogleSignin.configure({ webClientId });
        await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
        const result = await GoogleSignin.signIn();
        if (result.type !== 'success') return;

        const idToken = result.data.idToken;
        if (!idToken) {
          throw new Error('Nenhum id_token recebido do Google');
        }

        const response = await api.post('/api/v1/auth/google', { id_token: idToken });
        const { access_token, refresh_token, user } = response.data;
        await SecureStoreWeb.setItemAsync('access_token', access_token);
        await SecureStoreWeb.setItemAsync('refresh_token', refresh_token);
        await SecureStoreWeb.setItemAsync('user', JSON.stringify(user));
        setState({ accessToken: access_token, refreshToken: refresh_token, user, loading: false });
      } else {
        // iOS: keep the existing expo-auth-session flow
        const discovery = {
          authorizationEndpoint: 'https://accounts.google.com/o/oauth2/v2/auth',
          tokenEndpoint: 'https://oauth2.googleapis.com/token',
        };

        const clientId = process.env.EXPO_PUBLIC_GOOGLE_CLIENT_ID || '';
        const redirectUri = AuthSession.makeRedirectUri({ scheme: 'finpilot' });

        const request = new AuthSession.AuthRequest({
          clientId,
          redirectUri,
          scopes: ['openid', 'email', 'profile'],
          responseType: 'id_token',
          usePKCE: false,
          extraParams: {
            nonce: Math.random().toString(36).substring(2),
          },
        });

        const result = await request.promptAsync(discovery);

        if (result.type === 'success') {
          const idToken = result.params?.id_token || (result as any).authentication?.idToken;
          if (idToken) {
            const response = await api.post('/api/v1/auth/google', {
              id_token: idToken,
            });
            const { access_token, refresh_token, user } = response.data;
            await SecureStoreWeb.setItemAsync('access_token', access_token);
            await SecureStoreWeb.setItemAsync('refresh_token', refresh_token);
            await SecureStoreWeb.setItemAsync('user', JSON.stringify(user));
            setState({ accessToken: access_token, refreshToken: refresh_token, user, loading: false });
          } else {
            throw new Error('Nenhum id_token recebido do Google');
          }
        } else if (result.type === 'error') {
          throw new Error(result.error?.message || 'Erro de autenticação com o Google');
        }
      }
    } catch (error) {
      console.error('Google login error:', error);
      throw error;
    }
  };

  return (
    <AuthContext.Provider value={{ state, login, loginWithGoogle, logout, refreshAccessToken }}>{children}</AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return context;
};
