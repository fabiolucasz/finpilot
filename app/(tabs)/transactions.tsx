// app/(tabs)/transactions.tsx
import React from 'react';
import { View, Text, ActivityIndicator, FlatList, StyleSheet } from 'react-native';
import { useTransactions } from '../../src/hooks/useTransactions';
import { FontAwesome } from '@expo/vector-icons';
import { colors } from '../../src/constants/design';

export default function TransactionsScreen() {
  const { data, isLoading, isError } = useTransactions();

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
  item: { padding: 12, borderBottomWidth: 1, borderBottomColor: colors.border },
  title: { fontSize: 16, fontWeight: '600', color: colors.text },
  amount: { fontSize: 14, color: colors.primary },
  date: { fontSize: 12, color: colors.textSecondary },
  empty: { textAlign: 'center', marginTop: 20, color: colors.textSecondary },
});
