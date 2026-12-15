// app/(tabs)/planning.tsx
import React, { useState, useMemo } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { FontAwesome } from '@expo/vector-icons';
import { colors, spacing, typography, radii } from '../../src/constants/theme';
import { Card } from '../../src/components/ui/Card';
import { useTransactions } from '../../src/hooks/useTransactions';
import { useAccounts, type FinancialAccount } from '../../src/hooks/useAccounts';

export default function PlanningScreen() {
  const now = new Date();
  const [currentYear, setCurrentYear] = useState(now.getFullYear());
  const [currentMonth, setCurrentMonth] = useState(now.getMonth()); // 0-indexed
  const [filterType, setFilterType] = useState<'ALL' | 'INCOME' | 'EXPENSE'>('ALL');

  const { data: allTransactions } = useTransactions();
  const { data: accounts } = useAccounts();

  const handlePreviousMonth = () => {
    if (currentMonth === 0) {
      setCurrentMonth(11);
      setCurrentYear((prev) => prev - 1);
    } else {
      setCurrentMonth((prev) => prev - 1);
    }
  };

  const handleNextMonth = () => {
    if (currentMonth === 11) {
      setCurrentMonth(0);
      setCurrentYear((prev) => prev + 1);
    } else {
      setCurrentMonth((prev) => prev + 1);
    }
  };

  const handleCurrentMonth = () => {
    const today = new Date();
    setCurrentYear(today.getFullYear());
    setCurrentMonth(today.getMonth());
  };

  const getMonthName = (monthIndex: number) => {
    const months = [
      'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
      'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
    ];
    return months[monthIndex];
  };

  const formatBRL = (cents: number): string => {
    const reais = cents / 100;
    return reais.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  };

  // Date ranges for current selected month and previous month
  const selectedMonthKey = `${currentYear}-${String(currentMonth + 1).padStart(2, '0')}`;
  const prevDate = new Date(currentYear, currentMonth - 1, 1);
  const prevMonthKey = `${prevDate.getFullYear()}-${String(prevDate.getMonth() + 1).padStart(2, '0')}`;

  const currentMonthTransactions = useMemo(
    () => (allTransactions ?? []).filter((tx) => tx.transaction_date.startsWith(selectedMonthKey)),
    [allTransactions, selectedMonthKey],
  );

  const prevMonthTransactions = useMemo(
    () => (allTransactions ?? []).filter((tx) => tx.transaction_date.startsWith(prevMonthKey)),
    [allTransactions, prevMonthKey],
  );

  const sumType = (items: typeof currentMonthTransactions, type: string) =>
    items.filter((tx) => tx.type === type).reduce((sum, tx) => sum + tx.amount_cents, 0);

  const currIncome = sumType(currentMonthTransactions, 'income');
  const currExpense = sumType(currentMonthTransactions, 'expense');
  const currNet = currIncome - currExpense;

  const prevIncome = sumType(prevMonthTransactions, 'income');
  const prevExpense = sumType(prevMonthTransactions, 'expense');
  const prevNet = prevIncome - prevExpense;

  const percentChange = (curr: number, prev: number) =>
    prev === 0 ? null : ((curr - prev) / prev) * 100;

  const incomeGrowth = percentChange(currIncome, prevIncome);
  const expenseGrowth = percentChange(currExpense, prevExpense);

  // Category breakdown for current month filtered by filterType
  const categoryAnalysis = useMemo(() => {
    const map = new Map<string, { name: string; color: string; icon: string; amount: number }>();
    for (const tx of currentMonthTransactions) {
      if (filterType === 'INCOME' && tx.type !== 'income') continue;
      if (filterType === 'EXPENSE' && tx.type !== 'expense') continue;
      if (filterType === 'ALL' && tx.type === 'transfer') continue;

      const key = tx.category_id ?? tx.category_name ?? 'Outros';
      const entry = map.get(key) ?? {
        name: tx.category_name ?? 'Outros',
        color: tx.category_color ?? colors.primary,
        icon: tx.category_icon ?? 'tag',
        amount: 0,
      };
      entry.amount += Math.abs(tx.amount_cents);
      map.set(key, entry);
    }
    const total = Array.from(map.values()).reduce((s, c) => s + c.amount, 0);
    return Array.from(map.entries())
      .map(([id, val]) => ({
        id,
        ...val,
        percentage: total === 0 ? 0 : (val.amount / total) * 100,
      }))
      .sort((a, b) => b.amount - a.amount);
  }, [currentMonthTransactions, filterType]);

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.title}>Planejamento & Análise</Text>
      <Text style={styles.subtitle}>Acompanhe suas reservas, orçamentos e comparativos mensais</Text>

      {/* Month Navigation */}
      <View style={styles.monthNavigation}>
        <TouchableOpacity style={styles.monthNavButton} onPress={handlePreviousMonth}>
          <FontAwesome name="chevron-left" size={16} color={colors.textPrimary} />
        </TouchableOpacity>
        <TouchableOpacity style={styles.monthNavCenter} onPress={handleCurrentMonth}>
          <Text style={styles.monthNavText}>{getMonthName(currentMonth)} {currentYear}</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.monthNavButton} onPress={handleNextMonth}>
          <FontAwesome name="chevron-right" size={16} color={colors.textPrimary} />
        </TouchableOpacity>
      </View>

      {/* Accounts as Financial Reserves / Cofrinhos */}
      <Text style={styles.sectionTitle}>Reservas e Contas (Cofrinhos)</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.accountsScroll}>
        {(accounts ?? []).map((acc: FinancialAccount) => (
          <Card key={acc.id} style={styles.reserveCard}>
            <View style={styles.reserveHeader}>
              <FontAwesome name="bank" size={16} color={colors.primary} />
              <Text style={styles.reserveName} numberOfLines={1}>{acc.name}</Text>
            </View>
            <Text style={[styles.reserveBalance, { color: acc.balance_cents >= 0 ? colors.income : colors.expense }]}>
              {formatBRL(acc.balance_cents)}
            </Text>
            <Text style={styles.reserveType}>Conta Ativa</Text>
          </Card>
        ))}
      </ScrollView>

      {/* Comparative Analysis Card */}
      <Text style={styles.sectionTitle}>Análise Comparativa (vs. Mês Anterior)</Text>
      <Card style={styles.analysisCard}>
        <View style={styles.analysisRow}>
          <View style={styles.analysisItem}>
            <Text style={styles.analysisLabel}>Receitas</Text>
            <Text style={[styles.analysisValue, { color: colors.income }]}>{formatBRL(currIncome)}</Text>
            <Text style={styles.analysisPrev}>Mês ant: {formatBRL(prevIncome)}</Text>
            {incomeGrowth !== null && (
              <Text style={[styles.growthText, { color: incomeGrowth >= 0 ? colors.income : colors.expense }]}>
                {incomeGrowth >= 0 ? '▲' : '▼'} {Math.abs(incomeGrowth).toFixed(1)}%
              </Text>
            )}
          </View>
          <View style={styles.analysisDivider} />
          <View style={styles.analysisItem}>
            <Text style={styles.analysisLabel}>Despesas</Text>
            <Text style={[styles.analysisValue, { color: colors.expense }]}>{formatBRL(currExpense)}</Text>
            <Text style={styles.analysisPrev}>Mês ant: {formatBRL(prevExpense)}</Text>
            {expenseGrowth !== null && (
              <Text style={[styles.growthText, { color: expenseGrowth <= 0 ? colors.income : colors.expense }]}>
                {expenseGrowth <= 0 ? '▼' : '▲'} {Math.abs(expenseGrowth).toFixed(1)}%
              </Text>
            )}
          </View>
        </View>

        <View style={styles.netBox}>
          <Text style={styles.netLabel}>Resultado Líquido do Mês</Text>
          <Text style={[styles.netValue, { color: currNet >= 0 ? colors.income : colors.expense }]}>
            {formatBRL(currNet)}
          </Text>
          <Text style={styles.netPrev}>Mês anterior: {formatBRL(prevNet)}</Text>
        </View>
      </Card>

      {/* Interactive Filters & Category Progress Bars */}
      <View style={styles.filterSectionHeader}>
        <Text style={styles.sectionTitle}>Distribuição por Categoria</Text>
        <View style={styles.filterTabs}>
          {(['ALL', 'INCOME', 'EXPENSE'] as const).map((type) => (
            <TouchableOpacity
              key={type}
              style={[styles.filterTab, filterType === type && styles.filterTabActive]}
              onPress={() => setFilterType(type)}
            >
              <Text style={[styles.filterTabText, filterType === type && styles.filterTabTextActive]}>
                {type === 'ALL' ? 'Todos' : type === 'INCOME' ? 'Receitas' : 'Despesas'}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      {categoryAnalysis.length === 0 ? (
        <Card style={styles.emptyCard}>
          <Text style={styles.emptyText}>Nenhum registro para este filtro neste mês.</Text>
        </Card>
      ) : (
        categoryAnalysis.map((cat) => (
          <Card key={cat.id} style={styles.categoryAnalysisCard}>
            <View style={styles.catHeader}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <View style={[styles.catBadge, { backgroundColor: cat.color }]}>
                  <FontAwesome name={cat.icon as any} size={14} color={colors.white} />
                </View>
                <Text style={styles.catName}>{cat.name}</Text>
              </View>
              <Text style={styles.catAmount}>{formatBRL(cat.amount)}</Text>
            </View>
            <View style={styles.progressBarBg}>
              <View style={[styles.progressBarFill, { width: `${Math.min(100, cat.percentage)}%`, backgroundColor: cat.color }]} />
            </View>
            <Text style={styles.catPercent}>{cat.percentage.toFixed(1)}% do total</Text>
          </Card>
        ))
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    padding: spacing.lg,
  },
  title: {
    ...typography.h2,
    color: colors.textPrimary,
    marginBottom: 4,
  },
  subtitle: {
    ...typography.body,
    color: colors.textMuted,
    marginBottom: spacing.lg,
    fontSize: 13,
  },
  monthNavigation: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    marginBottom: spacing.lg,
  },
  monthNavButton: {
    padding: spacing.xs,
  },
  monthNavCenter: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  monthNavText: {
    ...typography.body,
    color: colors.textPrimary,
    fontWeight: '600',
  },
  sectionTitle: {
    ...typography.h3,
    color: colors.textSecondary,
    marginBottom: spacing.sm,
    fontSize: 15,
  },
  accountsScroll: {
    marginBottom: spacing.lg,
  },
  reserveCard: {
    width: 150,
    padding: 14,
    marginRight: 10,
    backgroundColor: colors.surface,
    borderRadius: radii.md,
  },
  reserveHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 6,
  },
  reserveName: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textPrimary,
    flex: 1,
  },
  reserveBalance: {
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 4,
  },
  reserveType: {
    fontSize: 11,
    color: colors.textMuted,
  },
  analysisCard: {
    padding: spacing.md,
    marginBottom: spacing.lg,
    backgroundColor: colors.surface,
    borderRadius: radii.md,
  },
  analysisRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  analysisItem: {
    flex: 1,
    alignItems: 'center',
  },
  analysisDivider: {
    width: 1,
    height: '80%',
    backgroundColor: colors.border,
    marginHorizontal: spacing.sm,
  },
  analysisLabel: {
    fontSize: 12,
    color: colors.textMuted,
    marginBottom: 2,
  },
  analysisValue: {
    fontSize: 16,
    fontWeight: '700',
  },
  analysisPrev: {
    fontSize: 11,
    color: colors.textMuted,
    marginTop: 2,
  },
  growthText: {
    fontSize: 11,
    fontWeight: '600',
    marginTop: 4,
  },
  netBox: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: spacing.sm,
    alignItems: 'center',
  },
  netLabel: {
    fontSize: 12,
    color: colors.textSecondary,
  },
  netValue: {
    fontSize: 18,
    fontWeight: '700',
    marginTop: 2,
  },
  netPrev: {
    fontSize: 11,
    color: colors.textMuted,
    marginTop: 2,
  },
  filterSectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  filterTabs: {
    flexDirection: 'row',
    backgroundColor: colors.surfaceElevated,
    borderRadius: 6,
    padding: 2,
    borderWidth: 1,
    borderColor: colors.border,
  },
  filterTab: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
  },
  filterTabActive: {
    backgroundColor: colors.primary,
  },
  filterTabText: {
    fontSize: 11,
    color: colors.textMuted,
  },
  filterTabTextActive: {
    color: colors.white,
    fontWeight: '600',
  },
  categoryAnalysisCard: {
    padding: 12,
    marginBottom: 8,
    backgroundColor: colors.surface,
    borderRadius: radii.md,
  },
  catHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  catBadge: {
    width: 26,
    height: 26,
    borderRadius: 13,
    justifyContent: 'center',
    alignItems: 'center',
  },
  catName: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  catAmount: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  progressBarBg: {
    height: 6,
    backgroundColor: colors.surfaceElevated,
    borderRadius: 3,
    overflow: 'hidden',
    marginBottom: 4,
  },
  progressBarFill: {
    height: '100%',
    borderRadius: 3,
  },
  catPercent: {
    fontSize: 10,
    color: colors.textMuted,
    textAlign: 'right',
  },
  emptyCard: {
    padding: 20,
    alignItems: 'center',
  },
  emptyText: {
    color: colors.textMuted,
    fontSize: 13,
  },
});
