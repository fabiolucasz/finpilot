// app/(tabs)/index.tsx
import React, { useState, useEffect } from 'react';
import { View, Text, ActivityIndicator, StyleSheet, ScrollView, TouchableOpacity, Platform, Modal } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { FontAwesome } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAuth } from '../../src/contexts/AuthContext';
import api from '../../src/api/client';
import { colors, spacing, typography, radii } from '../../src/constants/theme';
import { useQuery } from '@tanstack/react-query';
import { getDashboard as getFirestoreDashboard } from '../../src/firebase/firestore';
import { useTransactions, type Transaction } from '../../src/hooks/useTransactions';

type DashboardResponse = {
  total_balance_cents: number;
  month_income_cents: number;
  month_expense_cents: number;
  month_net_cents: number;
  year: number;
  month: number;
  comparison_previous_month: {
    previous_income_cents: number;
    previous_expense_cents: number;
    income_growth_pct: number | null;
    expense_growth_pct: number | null;
  };
  spending_by_category: Array<{
    category_id: string | null;
    category_name: string;
    icon: string;
    color: string;
    amount_cents: number;
    percentage: number;
  }>;
  recent_transactions: Array<{
    id: string;
    description: string;
    amount_cents: number;
    type: string;
    category_name: string | null;
    category_icon: string | null;
    category_color: string | null;
    account_name: string;
    transaction_date: string; // ISO date
  }>;
};

export default function DashboardScreen(): React.JSX.Element {
  const { state } = useAuth();

  const now = new Date();
  const [currentYear, setCurrentYear] = useState(now.getFullYear());
  const [currentMonth, setCurrentMonth] = useState(now.getMonth()); // 0-indexed

  // Category budgets state (read-only on dashboard)
  const [budgets, setBudgets] = useState<Record<string, number>>({});

  // Category transaction drill-down modal state
  const [selectedCatForTx, setSelectedCatForTx] = useState<{ id: string; name: string } | null>(null);
  const [catModalYear, setCatModalYear] = useState(currentYear);
  const [catModalMonth, setCatModalMonth] = useState(currentMonth);

  const { data: allTransactions } = useTransactions();
  const availableMonthKeys = React.useMemo(
    () => [...new Set((allTransactions ?? []).map((t) => t.transaction_date.slice(0, 7)))].sort(),
    [allTransactions],
  );

  useEffect(() => {
    AsyncStorage.getItem('finpilot_category_budgets').then((res) => {
      if (res) {
        try {
          setBudgets(JSON.parse(res));
        } catch {}
      }
    });
  }, []);

  const selectedYear = currentYear;
  const selectedMonth = currentMonth + 1; // 1-indexed

  const currentMonthKey = `${selectedYear}-${String(selectedMonth).padStart(2, '0')}`;
  const hasPrevious = availableMonthKeys.some((mk) => mk < currentMonthKey);
  const hasNext = availableMonthKeys.some((mk) => mk > currentMonthKey);

  const handlePreviousMonth = () => {
    if (!hasPrevious) return;
    if (currentMonth === 0) {
      setCurrentMonth(11);
      setCurrentYear((prev) => prev - 1);
    } else {
      setCurrentMonth((prev) => prev - 1);
    }
  };

  const handleNextMonth = () => {
    if (!hasNext) return;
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

  const { data, isLoading, error, refetch } = useQuery<DashboardResponse>({
    queryKey: ['dashboard', selectedYear, selectedMonth],
    queryFn: async () => {
      if (Platform.OS !== 'web') {
        return getFirestoreDashboard(selectedYear, selectedMonth);
      }
      const res = await api.get('/api/v1/analytics/dashboard', {
        params: { year: selectedYear, month: selectedMonth },
      });
      return res.data;
    },
    enabled: !!state.user,
  });

  React.useEffect(() => {
    refetch();
  }, [selectedYear, selectedMonth, refetch]);

  if (isLoading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  if (error || !data) {
    return (
      <View style={styles.center}>
        <Text style={styles.error}>Não foi possível carregar o dashboard.</Text>
      </View>
    );
  }

  const formatBRL = (cents: number): string => {
    const reais = cents / 100;
    return reais.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  };

  const formatDate = (dateString: string) => {
    if (!dateString) return '';
    const parts = dateString.split('-');
    if (parts.length === 3) {
      return `${parts[2]}/${parts[1]}/${parts[0]}`;
    }
    return new Date(dateString).toLocaleDateString('pt-BR');
  };

  const CATEGORY_ICONS = [
    'tag',
    'shopping-bag',
    'cutlery',
    'home',
    'car',
    'heart',
    'book',
    'film',
    'briefcase',
    'dollar',
    'gift',
    'plane',
    'coffee',
    'medkit',
    'wrench',
    'futbol-o',
  ];

  const getIconForCategory = (iconName: string | null): string => {
    if (!iconName) return 'tag';
    if (CATEGORY_ICONS.includes(iconName as any)) {
      return iconName;
    }
    return 'tag';
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content}>
        {/* Header */}
        <Text style={styles.title}>Dashboard Financeiro</Text>

        {/* Month Navigation */}
        <View style={styles.monthNavigation}>
          <TouchableOpacity
            style={[styles.monthNavButton, !hasPrevious && styles.monthNavButtonDisabled]}
            onPress={handlePreviousMonth}
            disabled={!hasPrevious}
            accessibilityLabel="Mês anterior"
          >
            <FontAwesome name="chevron-left" size={16} color={hasPrevious ? colors.textPrimary : colors.textMuted} />
          </TouchableOpacity>
          <TouchableOpacity style={styles.monthNavCenter} onPress={handleCurrentMonth}>
            <Text style={styles.monthNavText}>{getMonthName(currentMonth)} {currentYear}</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.monthNavButton, !hasNext && styles.monthNavButtonDisabled]}
            onPress={handleNextMonth}
            disabled={!hasNext}
            accessibilityLabel="Próximo mês"
          >
            <FontAwesome name="chevron-right" size={16} color={hasNext ? colors.textPrimary : colors.textMuted} />
          </TouchableOpacity>
        </View>

        {/* Balance card */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Saldo Total ({getMonthName(currentMonth)})</Text>
          <Text style={styles.balance}>{formatBRL(data.total_balance_cents)}</Text>
        </View>

        {/* Income / Expense summary */}
        <View style={styles.row}>
          <View style={styles.summaryBox}>
            <Text style={styles.summaryLabel}>Receitas (mês)</Text>
            <Text style={[styles.summaryValue, styles.incomeValue]}>{formatBRL(data.month_income_cents)}</Text>
          </View>
          <View style={styles.summaryBox}>
            <Text style={styles.summaryLabel}>Despesas (mês)</Text>
            <Text style={[styles.summaryValue, styles.expenseValue]}>{formatBRL(data.month_expense_cents)}</Text>
          </View>
          <View style={styles.summaryBox}>
            <Text style={styles.summaryLabel}>Líquido (mês)</Text>
            <Text style={[styles.summaryValue, { color: data.month_net_cents >= 0 ? colors.income : colors.expense }]}>{formatBRL(data.month_net_cents)}</Text>
          </View>
        </View>

        {/* Despesas por Categoria (com Orçamento e Alertas) */}
        <Text style={styles.sectionTitle}>Despesas por Categoria (Toque para ver transações)</Text>
        {data.spending_by_category.length === 0 ? (
          <Text style={styles.emptyText}>Nenhuma despesa neste mês.</Text>
        ) : (
          data.spending_by_category.map((cat) => {
            const catId = cat.category_id ?? cat.category_name;
            const planned = budgets[catId] ?? 0;
            const spent = cat.amount_cents;
            const ratio = planned > 0 ? (spent / planned) * 100 : 0;

            let alertBadge = null;
            if (planned > 0) {
              if (ratio >= 100) {
                alertBadge = { text: '100% - Estourado!', color: colors.expense };
              } else if (ratio >= 90) {
                alertBadge = { text: '90% - Limite!', color: '#F97316' };
              } else if (ratio >= 80) {
                alertBadge = { text: '80% - Alerta', color: '#F59E0B' };
              } else if (ratio >= 50) {
                alertBadge = { text: '50% - Atenção', color: '#3B82F6' };
              }
            }

            return (
              <TouchableOpacity
                key={catId}
                activeOpacity={0.8}
                onPress={() => {
                  setSelectedCatForTx({ id: catId, name: cat.category_name });
                  setCatModalYear(currentYear);
                  setCatModalMonth(currentMonth);
                }}
              >
                <View style={styles.categoryAnalysisCard}>
                  <View style={styles.catHeader}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
                      <View style={[styles.catBadge, { backgroundColor: cat.color }]}>
                        <FontAwesome name={getIconForCategory(cat.icon) as any} size={14} color={colors.white} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.catName} numberOfLines={1}>{cat.category_name}</Text>
                        <Text style={styles.catBudgetInfo}>
                          Planejado: {planned > 0 ? formatBRL(planned) : 'Não definido'}
                        </Text>
                      </View>
                    </View>
                    <Text style={styles.catAmount}>{formatBRL(spent)}</Text>
                  </View>

                  {alertBadge && (
                    <View style={[styles.alertBadgeBox, { backgroundColor: alertBadge.color + '20', borderColor: alertBadge.color }]}>
                      <FontAwesome name="exclamation-triangle" size={12} color={alertBadge.color} />
                      <Text style={[styles.alertBadgeText, { color: alertBadge.color }]}>{alertBadge.text}</Text>
                    </View>
                  )}

                  <View style={styles.progressBarBg}>
                    <View
                      style={[
                        styles.progressBarFill,
                        {
                          width: `${Math.min(100, ratio > 0 ? ratio : cat.percentage)}%`,
                          backgroundColor: ratio >= 100 ? colors.expense : cat.color,
                        },
                      ]}
                    />
                  </View>
                  <Text style={styles.catPercent}>
                    {planned > 0 ? `${ratio.toFixed(1)}% do orçamento` : `${cat.percentage.toFixed(1)}% do total`}
                  </Text>
                </View>
              </TouchableOpacity>
            );
          })
        )}

        {/* Recent transactions */}
        <Text style={styles.sectionTitle}>Transações Recentes</Text>
        {data.recent_transactions.length === 0 ? (
          <Text style={styles.emptyText}>Nenhuma transação encontrada para este mês.</Text>
        ) : (
          data.recent_transactions.map((tx) => (
            <View key={tx.id} style={styles.txRow}>
              <View style={styles.txInfo}>
                <Text style={styles.txDesc}>{tx.description}</Text>
                <Text style={styles.txDate}>{formatDate(tx.transaction_date)}</Text>
              </View>
              <Text style={[styles.txAmount, { color: tx.type === 'income' ? colors.income : colors.expense }]}>
                {tx.type === 'income' ? '+' : '-'}{formatBRL(Math.abs(tx.amount_cents))}
              </Text>
            </View>
          ))
        )}
      </ScrollView>

      {/* Modal: Transações da Categoria */}
      <Modal visible={Boolean(selectedCatForTx)} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { maxHeight: '90%' }]}>
            <View style={styles.modalHeader}>
              <View>
                <Text style={styles.modalTitle}>{selectedCatForTx?.name}</Text>
                <Text style={styles.accountType}>Transações da Categoria</Text>
              </View>
              <TouchableOpacity onPress={() => setSelectedCatForTx(null)}>
                <FontAwesome name="times" size={20} color={colors.textMuted} />
              </TouchableOpacity>
            </View>

            {/* Month Navigation */}
            <View style={styles.modalMonthNav}>
              <TouchableOpacity
                onPress={() => {
                  if (catModalMonth === 0) {
                    setCatModalMonth(11);
                    setCatModalYear((prev) => prev - 1);
                  } else {
                    setCatModalMonth((prev) => prev - 1);
                  }
                }}
              >
                <FontAwesome name="chevron-left" size={14} color={colors.textPrimary} />
              </TouchableOpacity>
              <Text style={styles.modalMonthText}>
                {['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'][catModalMonth]} {catModalYear}
              </Text>
              <TouchableOpacity
                onPress={() => {
                  if (catModalMonth === 11) {
                    setCatModalMonth(0);
                    setCatModalYear((prev) => prev + 1);
                  } else {
                    setCatModalMonth((prev) => prev + 1);
                  }
                }}
              >
                <FontAwesome name="chevron-right" size={14} color={colors.textPrimary} />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} style={{ marginTop: 6 }}>
              {(() => {
                const startDate = new Date(catModalYear, catModalMonth, 1).toISOString().split('T')[0];
                const endDate = new Date(catModalYear, catModalMonth + 1, 0).toISOString().split('T')[0];
                const txs = (allTransactions ?? []).filter((tx: Transaction) => {
                  if (!selectedCatForTx) return false;
                  const matchesCat = tx.category_id === selectedCatForTx.id || tx.category_name === selectedCatForTx.name;
                  const inDate = tx.transaction_date >= startDate && tx.transaction_date <= endDate;
                  return matchesCat && inDate;
                });

                if (txs.length === 0) {
                  return <Text style={styles.emptyTextModal}>Nenhum lançamento nesta categoria para este mês.</Text>;
                }

                return txs.map((tx: Transaction) => (
                  <View key={tx.id} style={styles.modalTxRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.modalTxDesc}>{tx.description}</Text>
                      <Text style={styles.modalTxDate}>{tx.transaction_date.split('-').reverse().join('/')}</Text>
                    </View>
                    <Text style={[styles.modalTxAmount, { color: tx.type === 'income' ? colors.income : colors.expense }]}>
                      {tx.type === 'income' ? '+' : '-'}{formatBRL(Math.abs(tx.amount_cents))}
                    </Text>
                  </View>
                ));
              })()}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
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
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: colors.background,
  },
  error: {
    color: colors.expense,
    ...typography.body,
  },
  title: {
    ...typography.h2,
    color: colors.textPrimary,
    marginBottom: spacing.md,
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
    justifyContent: 'center',
    alignItems: 'center',
  },
  monthNavButtonDisabled: {
    opacity: 0.3,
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
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    padding: spacing.md,
    marginBottom: spacing.lg,
  },
  cardTitle: {
    ...typography.body,
    color: colors.textSecondary,
    marginBottom: spacing.xs,
  },
  balance: {
    ...typography.h1,
    color: colors.primary,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: spacing.lg,
  },
  summaryBox: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: radii.sm,
    padding: spacing.sm,
    marginHorizontal: spacing.xs / 2,
    alignItems: 'center',
  },
  summaryLabel: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  summaryValue: {
    ...typography.body,
    color: colors.textPrimary,
    marginTop: spacing.xs / 2,
  },
  incomeValue: {
    color: colors.income,
  },
  expenseValue: {
    color: colors.expense,
  },
  sectionTitle: {
    ...typography.h2,
    color: colors.textPrimary,
    marginTop: spacing.lg,
    marginBottom: spacing.sm,
  },
  emptyText: {
    ...typography.body,
    color: colors.textSecondary,
    fontStyle: 'italic',
    marginVertical: spacing.sm,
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
  catBudgetInfo: {
    fontSize: 11,
    color: colors.textMuted,
    marginTop: 1,
  },
  catAmount: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  alertBadgeBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
    alignSelf: 'flex-start',
    marginBottom: 6,
  },
  alertBadgeText: {
    fontSize: 10,
    fontWeight: '700',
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
  txRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: spacing.xs,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  txInfo: {
    flex: 1,
  },
  txDesc: {
    ...typography.body,
    color: colors.textPrimary,
  },
  txDate: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  txAmount: {
    ...typography.body,
    fontWeight: '600',
  },
  // Modal Month Nav for Category Txs
  modalMonthNav: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.surfaceElevated,
    borderRadius: 8,
    padding: 10,
    marginBottom: 12,
  },
  modalMonthText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  emptyTextModal: {
    textAlign: 'center',
    color: colors.textMuted,
    fontStyle: 'italic',
    paddingVertical: 20,
  },
  modalTxRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  modalTxDesc: {
    fontSize: 14,
    color: colors.textPrimary,
    fontWeight: '500',
  },
  modalTxDate: {
    fontSize: 11,
    color: colors.textMuted,
    marginTop: 2,
  },
  modalTxAmount: {
    fontSize: 14,
    fontWeight: '700',
  },
  // Modal
  modalOverlay: {
    flex: 1,
    backgroundColor: colors.overlay,
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    maxHeight: '80%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  accountType: {
    fontSize: 12,
    color: colors.textMuted,
    marginTop: 2,
  },
});
