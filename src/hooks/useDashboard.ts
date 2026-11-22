import { useQuery } from '@tanstack/react-query';
import api from '../api/client';
import { Platform } from 'react-native';
import { getDashboard as getFirestoreDashboard } from '../firebase/firestore';

interface DashboardData {
  total_balance_cents: number;
  monthly_income_cents: number;
  monthly_expense_cents: number;
  net_balance_cents: number;
}

export const useDashboard = () => {
  return useQuery<DashboardData>({
    queryKey: ['dashboard'],
    queryFn: async () => {
      if (Platform.OS !== 'web') return getFirestoreDashboard();
      const response = await api.get('/api/v1/analytics/dashboard');
      return response.data;
    },
    staleTime: 2 * 60 * 1000, // 2 minutes
  });
};
