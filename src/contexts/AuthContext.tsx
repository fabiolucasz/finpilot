// src/contexts/AuthContext.tsx
import React, { createContext, useContext, useState, ReactNode, useEffect } from 'react';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import api from '../api/client';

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
  logout: () => Promise<void>;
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

  return (
    <AuthContext.Provider value={{ state, login, logout }}>{children}</AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return context;
};
