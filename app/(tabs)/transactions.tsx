// app/(tabs)/transactions.tsx
import React, { useState } from 'react';
import { View, Text, ActivityIndicator, FlatList, StyleSheet, TextInput, TouchableOpacity } from 'react-native';
import { useTransactions } from '../../src/hooks/useTransactions';
import { FontAwesome } from '@expo/vector-icons';
import { colors } from '../../src/constants/design';

export default function TransactionsScreen() {
  // Local filter state
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');
  const [categoryId, setCategoryId] = useState<string>('');
  const [appliedFilters, setAppliedFilters] = useState<{ startDate?: string; endDate?: string; categoryId?: string }>({});

  // Query with applied filters
  const { data, isLoading, isError } = useTransactions(appliedFilters);

  const applyFilters = () => {
    setAppliedFilters({
      ...(startDate ? { startDate } : {}),
      ...(endDate ? { endDate } : {}),
      ...(categoryId ? { categoryId } : {}),
    });
  };

  if (isLoading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  if (isError) {
    return (
      <View style={styles.centered}>
        <Text style={styles.error}>Erro ao carregar transações.</Text>
      </View>
    );
  }

  const renderItem = ({ item }: { item: any }) => (
    <View style={styles.item}>
      <Text style={styles.title}>{item.description ?? 'Transação'}</Text>
      <Text style={styles.amount}>R$ {(item.amount_cents / 100).toFixed(2)}</Text>
      <Text style={styles.date}>{new Date(item.created_at).toLocaleDateString()}</Text>
    </View>
  );

  return (
    <View style={styles.container}>
      {/* Filters */}
      <View style={styles.filterContainer}>
        <TextInput
          style={styles.filterInput}
          placeholder="Data início (YYYY-MM-DD)"
          value={startDate}
          onChangeText={setStartDate}
        />
        <TextInput
          style={styles.filterInput}
          placeholder="Data fim (YYYY-MM-DD)"
          value={endDate}
          onChangeText={setEndDate}
        />
        <TextInput
          style={styles.filterInput}
          placeholder="ID da categoria"
          value={categoryId}
          onChangeText={setCategoryId}
        />
        <TouchableOpacity style={styles.filterButton} onPress={applyFilters}>
          <Text style={styles.filterButtonText}>Aplicar filtros</Text>
        </TouchableOpacity>
      </View>
      <FlatList
        data={data?.transactions ?? []}
        keyExtractor={(item) => String(item.id)}
        renderItem={renderItem}
        ListEmptyComponent={<Text style={styles.empty}>Nenhuma transação encontrada.</Text>}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background, padding: 16 },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  error: { color: colors.error },
  item: { padding: 12, borderBottomWidth: 1, borderBottomColor: colors.surface },
  title: { fontSize: 16, fontWeight: '600', color: colors.textPrimary },
  amount: { fontSize: 14, color: colors.primary },
  date: { fontSize: 12, color: colors.textSecondary },
  empty: { textAlign: 'center', marginTop: 20, color: colors.textSecondary },
  // Filter UI styles
  filterContainer: { marginBottom: 12 },
  filterInput: { backgroundColor: colors.surface, padding: 8, marginBottom: 8, borderRadius: 4 },
  filterButton: { backgroundColor: colors.primary, paddingVertical: 8, borderRadius: 4, alignItems: 'center' },
  filterButtonText: { color: '#fff', fontWeight: '600' },
});
