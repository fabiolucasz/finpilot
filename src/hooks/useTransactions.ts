// src/hooks/useTransactions.ts
import { useQuery } from '@tanstack/react-query';
import api from '../api/client';

export interface Transaction {
  id: string;
  description?: string;
  amount_cents: number;
  type: 'income' | 'expense' | 'transfer';
  transaction_date: string;
  category_id?: string;
  category_name?: string;
  category_icon?: string;
  category_color?: string;
  account_name?: string;
}

interface Category {
  id: string;
  name: string;
  icon: string;
  color: string;
  type: string;
}

export const useTransactions = (filters?: {
  startDate?: string;
  endDate?: string;
  categoryId?: string;
  type?: string;
}) => {
  return useQuery<Transaction[]>({
    queryKey: ['transactions', filters],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (filters?.startDate) params.append('start_date', filters.startDate);
      if (filters?.endDate) params.append('end_date', filters.endDate);
      if (filters?.categoryId) params.append('category_id', filters.categoryId);
      if (filters?.type) params.append('type', filters.type);
      const query = params.toString();
      const url = query ? `/api/v1/transactions?${query}` : '/api/v1/transactions';
      const response = await api.get(url);
      return response.data;
    },
    staleTime: 2 * 60 * 1000, // 2 minutes
  });
};

export const useCategories = () => {
  return useQuery<Category[]>({
    queryKey: ['categories'],
    queryFn: async () => {
      const response = await api.get('/api/v1/categories');
      return response.data;
    },
    staleTime: 10 * 60 * 1000, // 10 minutes
  });
};
