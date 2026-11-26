// src/hooks/useTransactions.ts
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import api from '../api/client';
import { Platform } from 'react-native';
import {
  createCategory as createFirestoreCategory,
  createTransaction as createFirestoreTransaction,
  deleteCategory as deleteFirestoreCategory,
  deleteTransaction as deleteFirestoreTransaction,
  listCategories as listFirestoreCategories,
  listTransactions as listFirestoreTransactions,
  updateCategory as updateFirestoreCategory,
  updateTransaction as updateFirestoreTransaction,
} from '../firebase/firestore';

export interface Transaction {
  id: string;
  account_id?: string;
  destination_account_id?: string | null;
  description: string;
  amount_cents: number;
  type: 'income' | 'expense' | 'transfer';
  transaction_date: string;
  settlement_date?: string | null;
  status?: string;
  category_id?: string | null;
  category_name?: string | null;
  category_icon?: string | null;
  category_color?: string | null;
  account_name?: string | null;
  notes?: string | null;
  recurrence_type?: string | null;
  recurrence_interval?: number | null;
  recurrence_count?: number | null;
  recurrence_end_date?: string | null;
  parent_transaction_id?: string | null;
  installment_number?: number | null;
  total_installments?: number | null;
}

export interface Category {
  id: string;
  name: string;
  icon: string;
  color: string;
  type: 'income' | 'expense' | 'transfer';
  is_system_default: boolean;
  parent_id?: string | null;
}

export interface CreateTransactionInput {
  account_id?: string;
  destination_account_id?: string;
  category_id?: string;
  amount_cents: number;
  type: 'income' | 'expense' | 'transfer';
  description: string;
  transaction_date?: string;
  notes?: string;
  recurrence_type?: string;
  recurrence_interval?: number;
  recurrence_count?: number;
  recurrence_end_date?: string;
  installment_number?: number;
  total_installments?: number;
}

export interface UpdateTransactionInput {
  account_id?: string;
  destination_account_id?: string;
  category_id?: string;
  amount_cents?: number;
  type?: 'income' | 'expense' | 'transfer';
  description?: string;
  transaction_date?: string;
  notes?: string;
  recurrence_type?: string;
  recurrence_interval?: number;
  recurrence_count?: number;
  recurrence_end_date?: string;
  installment_number?: number;
  total_installments?: number;
  edit_scope?: string;
}

export interface CreateCategoryInput {
  name: string;
  icon?: string;
  color?: string;
  type: 'income' | 'expense' | 'transfer';
  parent_id?: string;
}

export interface UpdateCategoryInput {
  name?: string;
  icon?: string;
  color?: string;
  type?: 'income' | 'expense' | 'transfer';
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
      if (Platform.OS !== 'web') {
        return listFirestoreTransactions(filters);
      }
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
    staleTime: 2 * 60 * 1000,
  });
};

export const useCategories = (type?: string) => {
  return useQuery<Category[]>({
    queryKey: ['categories', type],
    queryFn: async () => {
      if (Platform.OS !== 'web') return listFirestoreCategories(type);
      const url = type ? `/api/v1/categories?type=${type}` : '/api/v1/categories';
      const response = await api.get(url);
      return response.data;
    },
    staleTime: 5 * 60 * 1000,
  });
};

export const useCreateTransaction = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (data: CreateTransactionInput) => {
      if (Platform.OS !== 'web') return createFirestoreTransaction(data);
      const response = await api.post('/api/v1/transactions', data);
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['transactions'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['accounts'] });
    },
  });
};

export const useUpdateTransaction = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: UpdateTransactionInput }) => {
      if (Platform.OS !== 'web') return updateFirestoreTransaction(id, data);
      const response = await api.put(`/api/v1/transactions/${id}`, data);
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['transactions'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['accounts'] });
    },
  });
};

export const useDeleteTransaction = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, scope }: { id: string; scope: 'single' | 'future' | 'all' }) => {
      if (Platform.OS !== 'web') return deleteFirestoreTransaction(id, scope);
      await api.delete(`/api/v1/transactions/${id}?scope=${scope}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['transactions'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['accounts'] });
    },
  });
};

export const useCreateCategory = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (data: CreateCategoryInput) => {
      if (Platform.OS !== 'web') return createFirestoreCategory(data);
      const response = await api.post('/api/v1/categories', data);
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['categories'] });
    },
  });
};

export const useUpdateCategory = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: UpdateCategoryInput }) => {
      if (Platform.OS !== 'web') return updateFirestoreCategory(id, data);
      const response = await api.put(`/api/v1/categories/${id}`, data);
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['categories'] });
      queryClient.invalidateQueries({ queryKey: ['transactions'] });
    },
  });
};

export const useDeleteCategory = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      if (Platform.OS !== 'web') return deleteFirestoreCategory(id);
      await api.delete(`/api/v1/categories/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['categories'] });
      queryClient.invalidateQueries({ queryKey: ['transactions'] });
    },
  });
};
