// src/hooks/useTransactions.ts
import { useQuery } from '@tanstack/react-query';
import api from '../api/client';

interface Transaction {
  id: string;
  description?: string;
  amount_cents: number;
  created_at: string;
}

interface TransactionsResponse {
  transactions: Transaction[];
}

export const useTransactions = (filters?: { startDate?: string; endDate?: string; categoryId?: string }) => {
  return useQuery<TransactionsResponse>({
    queryKey: ['transactions', filters],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (filters?.startDate) params.append('start_date', filters.startDate);
      if (filters?.endDate) params.append('end_date', filters.endDate);
      if (filters?.categoryId) params.append('category_id', filters.categoryId);
      const query = params.toString();
      const url = query ? `/api/v1/transactions?${query}` : '/api/v1/transactions';
      const response = await api.get(url);
      return response.data;
    },
    staleTime: 5 * 60 * 1000, // 5 minutes
  });
};
