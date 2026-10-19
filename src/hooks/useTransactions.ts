// src/hooks/useTransactions.ts
import { useQuery } from '@tanstack/react-query';
import api from '../api/client';

export const useTransactions = () => {
  return useQuery(['transactions'], async () => {
    const response = await api.get('/api/v1/transactions');
    return response.data;
  }, {
    staleTime: 5 * 60 * 1000, // 5 minutes
  });
};
