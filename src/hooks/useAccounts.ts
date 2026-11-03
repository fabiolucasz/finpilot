// src/hooks/useAccounts.ts
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import api from '../api/client';

export interface FinancialAccount {
  id: string;
  name: string;
  account_type: 'checking' | 'savings' | 'cash_wallet' | 'credit_card' | 'investment';
  balance_cents: number;
  currency: string;
  color?: string;
  is_manual: boolean;
  is_active: boolean;
  created_at: string;
}

export interface AccountCreateInput {
  name: string;
  account_type: 'checking' | 'savings' | 'cash_wallet' | 'credit_card' | 'investment';
  initial_balance_cents: number;
  currency?: string;
  color?: string;
}

export interface AccountUpdateInput {
  name?: string;
  account_type?: 'checking' | 'savings' | 'cash_wallet' | 'credit_card' | 'investment';
  color?: string;
}

export const useAccounts = () => {
  return useQuery<FinancialAccount[]>({
    queryKey: ['accounts'],
    queryFn: async () => {
      const response = await api.get('/api/v1/accounts');
      return response.data;
    },
    staleTime: 2 * 60 * 1000,
  });
};

export const useCreateAccount = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: AccountCreateInput) => {
      const response = await api.post('/api/v1/accounts', input);
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['accounts'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });
};

export const useUpdateAccount = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: AccountUpdateInput }) => {
      const response = await api.put(`/api/v1/accounts/${id}`, data);
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['accounts'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });
};

export const useDeleteAccount = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/api/v1/accounts/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['accounts'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });
};

