import React from 'react';
import { Text, Button } from 'react-native';
import renderer, { act } from 'react-test-renderer';
import { AuthProvider, useAuth } from '../src/contexts/AuthContext';
import * as firestoreModule from '../src/firebase/firestore';

jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn().mockResolvedValue(null),
  setItemAsync: jest.fn().mockResolvedValue(null),
  deleteItemAsync: jest.fn().mockResolvedValue(null),
}));

const mockAuthInstance = {
  onAuthStateChanged: jest.fn((cb) => {
    cb({ uid: '123', email: 'test@example.com', emailVerified: true });
    return jest.fn();
  }),
  signInWithEmailAndPassword: jest.fn().mockResolvedValue({ user: { uid: '123', email: 'test@example.com' } }),
  signOut: jest.fn().mockResolvedValue(undefined),
};

jest.mock('@react-native-firebase/auth', () => {
  const fn = jest.fn(() => mockAuthInstance);
  (fn as any).GoogleAuthProvider = { credential: jest.fn() };
  return fn;
});

jest.mock('../src/firebase/firestore', () => ({
  ensureFirebaseUserProfile: jest.fn().mockResolvedValue({
    id: '123',
    email: 'test@example.com',
    full_name: 'Test User',
    created_at: '2026-01-01',
  }),
}));

const TestComponent = () => {
  const { state, login, logout } = useAuth();
  return (
    <>
      <Text>{state.user ? state.user.email : 'No user'}</Text>
      <Button title="Login" onPress={() => void login('test@example.com', 'password123')} />
      <Button title="Logout" onPress={() => void logout()} />
    </>
  );
};

test('AuthProvider initializes and handles auth state change', async () => {
  let tree: any;
  await act(async () => {
    tree = renderer.create(
      <AuthProvider>
        <TestComponent />
      </AuthProvider>
    );
  });
  expect(tree.root.findAllByType(Text)[0].props.children).toBe('test@example.com');
});

test('AuthContext login and logout actions work successfully', async () => {
  let tree: any;
  await act(async () => {
    tree = renderer.create(
      <AuthProvider>
        <TestComponent />
      </AuthProvider>
    );
  });

  const buttons = tree.root.findAllByType(Button);
  await act(async () => {
    await buttons[0].props.onPress(); // Login
  });
  expect(mockAuthInstance.signInWithEmailAndPassword).toHaveBeenCalledWith('test@example.com', 'password123');

  await act(async () => {
    await buttons[1].props.onPress(); // Logout
  });
  expect(mockAuthInstance.signOut).toHaveBeenCalled();
});

test('AuthContext falls back gracefully when ensureFirebaseUserProfile fails', async () => {
  (firestoreModule.ensureFirebaseUserProfile as jest.Mock).mockRejectedValueOnce(new Error('Profile load failed'));

  let tree: any;
  await act(async () => {
    tree = renderer.create(
      <AuthProvider>
        <TestComponent />
      </AuthProvider>
    );
  });
  expect(tree.root.findAllByType(Text)[0].props.children).toBe('test@example.com');
});
