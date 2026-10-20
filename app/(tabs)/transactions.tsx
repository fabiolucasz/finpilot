// app/(tabs)/transactions.tsx
import React, { useState } from 'react';
import {
  View,
  Text,
  ActivityIndicator,
  FlatList,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
} from 'react-native';
import { FontAwesome } from '@expo/vector-icons';
import { useTransactions, useCategories, type Transaction } from '../../src/hooks/useTransactions';
import { colors } from '../../src/constants/theme';
import { Card } from '../../src/components/ui/Card';

type FilterType = 'ALL' | 'INCOME' | 'EXPENSE' | 'TRANSFER';

export default function TransactionsScreen() {
  const [filterType, setFilterType] = useState<FilterType>('ALL');
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [showFilters, setShowFilters] = useState(false);

  const { data: transactionsData, isLoading, isError, refetch } = useTransactions({
    type: filterType === 'ALL' ? undefined : filterType.toLowerCase(),
    categoryId: selectedCategory || undefined,
  });

  const { data: categories } = useCategories();

  const transactions = transactionsData || [];

  const formatBRL = (cents: number) => {
    return (cents / 100).toLocaleString('pt-BR', {
      style: 'currency',
      currency: 'BRL',
    });
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: '2-digit',
    });
  };

  const getIconForType = (type: string) => {
    switch (type) {
      case 'income':
        return 'arrow-down';
      case 'expense':
        return 'arrow-up';
      case 'transfer':
        return 'exchange';
      default:
        return 'circle';
    }
  };

  const getColorForType = (type: string) => {
    switch (type) {
      case 'income':
        return colors.income;
      case 'expense':
        return colors.expense;
      case 'transfer':
        return colors.info;
      default:
        return colors.textMuted;
    }
  };

  const totalIncome = transactions
    .filter((t) => t.type === 'income')
    .reduce((sum, t) => sum + t.amount_cents, 0);

  const totalExpense = transactions
    .filter((t) => t.type === 'expense')
    .reduce((sum, t) => sum + t.amount_cents, 0);

  const renderItem = ({ item }: { item: Transaction }) => (
    <Card style={styles.transactionCard}>
      <View style={styles.transactionHeader}>
        <View style={[styles.iconContainer, { backgroundColor: item.category_color || colors.surface }]}>
          <FontAwesome
            name={item.category_icon || getIconForType(item.type) as any}
            size={20}
            color={colors.textPrimary}
          />
        </View>
        <View style={styles.transactionInfo}>
          <Text style={styles.transactionDescription}>{item.description}</Text>
          <Text style={styles.transactionMeta}>
            {item.category_name || 'Sem categoria'} • {formatDate(item.transaction_date)}
          </Text>
        </View>
        <View style={styles.transactionAmountContainer}>
          <Text style={[styles.transactionAmount, { color: getColorForType(item.type) }]}>
            {item.type === 'income' ? '+' : item.type === 'expense' ? '-' : ''}
            {formatBRL(item.amount_cents)}
          </Text>
        </View>
      </View>
    </Card>
  );

  const renderFilterButton = (type: FilterType, label: string) => (
    <TouchableOpacity
      style={[styles.filterButton, filterType === type && styles.filterButtonActive]}
      onPress={() => setFilterType(type)}
    >
      <Text style={[styles.filterButtonText, filterType === type && styles.filterButtonTextActive]}>
        {label}
      </Text>
    </TouchableOpacity>
  );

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
        <FontAwesome name="exclamation-circle" size={48} color={colors.expense} />
        <Text style={styles.errorText}>Erro ao carregar transações</Text>
        <TouchableOpacity style={styles.retryButton} onPress={() => refetch()}>
          <Text style={styles.retryButtonText}>Tentar novamente</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <ScrollView style={styles.scrollView} showsVerticalScrollIndicator={false}>
        {/* Summary Card */}
        <Card style={styles.summaryCard}>
          <Text style={styles.summaryTitle}>Resumo do período</Text>
          <View style={styles.summaryRow}>
            <View style={styles.summaryItem}>
              <FontAwesome name="arrow-down" size={16} color={colors.income} />
              <Text style={styles.summaryLabel}>Receitas</Text>
              <Text style={[styles.summaryValue, { color: colors.income }]}>
                {formatBRL(totalIncome)}
              </Text>
            </View>
            <View style={styles.summaryDivider} />
            <View style={styles.summaryItem}>
              <FontAwesome name="arrow-up" size={16} color={colors.expense} />
              <Text style={styles.summaryLabel}>Despesas</Text>
              <Text style={[styles.summaryValue, { color: colors.expense }]}>
                {formatBRL(totalExpense)}
              </Text>
            </View>
          </View>
          <View style={styles.balanceRow}>
            <Text style={styles.balanceLabel}>Saldo líquido</Text>
            <Text
              style={[
                styles.balanceValue,
                { color: totalIncome - totalExpense >= 0 ? colors.income : colors.expense },
              ]}
            >
              {formatBRL(totalIncome - totalExpense)}
            </Text>
          </View>
        </Card>

        {/* Filter Buttons */}
        <View style={styles.filterContainer}>
          {renderFilterButton('ALL', 'Todas')}
          {renderFilterButton('INCOME', 'Receitas')}
          {renderFilterButton('EXPENSE', 'Despesas')}
          {renderFilterButton('TRANSFER', 'Transferências')}
        </View>

        {/* Category Filter */}
        {categories && categories.length > 0 && (
          <View style={styles.categoryFilterContainer}>
            <TouchableOpacity
              style={styles.categoryFilterToggle}
              onPress={() => setShowFilters(!showFilters)}
            >
              <FontAwesome name="filter" size={16} color={colors.textMuted} />
              <Text style={styles.categoryFilterToggleText}>
                {selectedCategory ? 'Filtro por categoria ativo' : 'Filtrar por categoria'}
              </Text>
              <FontAwesome
                name={showFilters ? 'chevron-up' : 'chevron-down'}
                size={16}
                color={colors.textMuted}
              />
            </TouchableOpacity>
            {showFilters && (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.categoryList}>
                <TouchableOpacity
                  style={[styles.categoryChip, !selectedCategory && styles.categoryChipActive]}
                  onPress={() => setSelectedCategory(null)}
                >
                  <Text style={[styles.categoryChipText, !selectedCategory && styles.categoryChipTextActive]}>
                    Todas
                  </Text>
                </TouchableOpacity>
                {categories.map((cat) => (
                  <TouchableOpacity
                    key={cat.id}
                    style={[
                      styles.categoryChip,
                      selectedCategory === cat.id && styles.categoryChipActive,
                      { borderColor: cat.color },
                    ]}
                    onPress={() => setSelectedCategory(cat.id)}
                  >
                    <FontAwesome name={cat.icon as any} size={14} color={selectedCategory === cat.id ? colors.primary : colors.textMuted} />
                    <Text
                      style={[
                        styles.categoryChipText,
                        selectedCategory === cat.id && styles.categoryChipTextActive,
                      ]}
                    >
                      {cat.name}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            )}
          </View>
        )}

        {/* Transactions List */}
        {transactions.length === 0 ? (
          <View style={styles.emptyContainer}>
            <FontAwesome name="inbox" size={64} color={colors.textMuted} />
            <Text style={styles.emptyText}>Nenhuma transação encontrada</Text>
          </View>
        ) : (
          <FlatList
            data={transactions}
            keyExtractor={(item) => String(item.id)}
            renderItem={renderItem}
            scrollEnabled={false}
          />
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scrollView: {
    flex: 1,
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: colors.background,
  },
  errorText: {
    color: colors.textMuted,
    marginTop: 16,
    fontSize: 16,
  },
  retryButton: {
    marginTop: 16,
    paddingHorizontal: 24,
    paddingVertical: 12,
    backgroundColor: colors.primary,
    borderRadius: 8,
  },
  retryButtonText: {
    color: colors.white,
    fontWeight: '600',
  },
  summaryCard: {
    margin: 16,
  },
  summaryTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: colors.textPrimary,
    marginBottom: 16,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  summaryItem: {
    flex: 1,
    alignItems: 'center',
  },
  summaryDivider: {
    width: 1,
    backgroundColor: colors.border,
    marginHorizontal: 16,
  },
  summaryLabel: {
    fontSize: 12,
    color: colors.textMuted,
    marginTop: 4,
  },
  summaryValue: {
    fontSize: 18,
    fontWeight: '700',
    marginTop: 4,
  },
  balanceRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  balanceLabel: {
    fontSize: 14,
    color: colors.textMuted,
  },
  balanceValue: {
    fontSize: 20,
    fontWeight: '700',
  },
  filterContainer: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    marginBottom: 16,
    gap: 8,
  },
  filterButton: {
    flex: 1,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
    backgroundColor: colors.surface,
    alignItems: 'center',
  },
  filterButtonActive: {
    backgroundColor: colors.primary,
  },
  filterButtonText: {
    fontSize: 12,
    color: colors.textMuted,
    fontWeight: '500',
  },
  filterButtonTextActive: {
    color: colors.white,
  },
  categoryFilterContainer: {
    marginBottom: 16,
  },
  categoryFilterToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 8,
  },
  categoryFilterToggleText: {
    flex: 1,
    fontSize: 14,
    color: colors.textMuted,
  },
  categoryList: {
    paddingHorizontal: 16,
    marginTop: 8,
  },
  categoryChip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: colors.surface,
    borderWidth: 2,
    borderColor: 'transparent',
    marginRight: 8,
    gap: 6,
  },
  categoryChipActive: {
    backgroundColor: colors.primarySubtle,
    borderColor: colors.primary,
  },
  categoryChipText: {
    fontSize: 12,
    color: colors.textMuted,
  },
  categoryChipTextActive: {
    color: colors.primary,
    fontWeight: '600',
  },
  transactionCard: {
    marginHorizontal: 16,
    marginBottom: 8,
  },
  transactionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  iconContainer: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  transactionInfo: {
    flex: 1,
  },
  transactionDescription: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.textPrimary,
    marginBottom: 4,
  },
  transactionMeta: {
    fontSize: 12,
    color: colors.textMuted,
  },
  transactionAmountContainer: {
    alignItems: 'flex-end',
  },
  transactionAmount: {
    fontSize: 16,
    fontWeight: '700',
  },
  emptyContainer: {
    paddingVertical: 64,
    alignItems: 'center',
  },
  emptyText: {
    marginTop: 16,
    fontSize: 16,
    color: colors.textMuted,
  },
});
