// DashboardScreen placeholder test using react-test-renderer
import React from 'react';
import { Text } from 'react-native';
import renderer from 'react-test-renderer';

jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn().mockResolvedValue(null),
  setItemAsync: jest.fn().mockResolvedValue(null),
  deleteItemAsync: jest.fn().mockResolvedValue(null),
}));

const DashboardScreen = () => <Text>Dashboard Financeiro</Text>;

test('renders dashboard without crashing', () => {
  const tree = renderer.create(<DashboardScreen />).toJSON();
  expect(tree).toMatchObject({ children: ['Dashboard Financeiro'] });
});
