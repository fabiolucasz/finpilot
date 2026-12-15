// app/(tabs)/index.tsx
import React, { useState, useEffect } from 'react';
import { View, Text, ActivityIndicator, StyleSheet, ScrollView, TouchableOpacity, Platform, Modal, TextInput, KeyboardAvoidingView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { FontAwesome } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAuth } from '../../src/contexts/AuthContext';
import api from '../../src/api/client';
import { colors, spacing, typography, radii } from '../../src/constants/theme';
import { useQuery } from '@tanstack/react-query';
import { getDashboard as getFirestoreDashboard } from '../../src/firebase/firestore';
import { useTransactions } from '../../src/hooks/useTransactions';
import { centsToMoneyInput, formatMoneyInput } from '../../src/utils/money';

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

  // Category budgets state
  const [budgets, setBudgets] = useState<Record<string, number>>({});
  const [isBudgetModalVisible, setIsBudgetModalVisible] = useState(false);
  const [selectedCatForBudget, setSelectedCatForBudget] = useState<{ id: string; name: string } | null>(null);
  const [budgetInput, setBudgetInput] = useState('');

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

  const openBudgetModal = (catId: string, catName: string, currentBudget: number) => {
    setSelectedCatForBudget({ id: catId, name: catName });
    setBudgetInput(currentBudget ? centsToMoneyInput(currentBudget) : '');
    setIsBudgetModalVisible(true);
  };

  const handleSaveBudget = async () => {
    if (!selectedCatForBudget) return;
    try {
      const clean = budgetInput.replace(/\./g, '').replace(',', '.');
      const val = parseFloat(clean);
      const cents = isNaN(val) ? 0 : Math.round(val * 100);
      const updated = { ...budgets, [selectedCatForBudget.id]: cents };
      setBudgets(updated);
      await AsyncStorage.setItem('finpilot_category_budgets', JSON.stringify(updated));
      setIsBudgetModalVisible(false);
      setSelectedCatForBudget(null);
      setBudgetInput('');
    } catch {}
  };

  const handleDeleteBudget = async () => {
    if (!selectedCatForBudget) return;
    try {
      const updated = { ...budgets };
      delete updated[selectedCatForBudget.id];
      setBudgets(updated);
      await AsyncStorage.setItem('finpilot_category_budgets', JSON.stringify(updated));
      setIsBudgetModalVisible(false);
      setSelectedCatForBudget(null);
      setBudgetInput('');
    } catch {}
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

        {/* Orçamento e Alertas por Categoria */}
        <Text style={styles.sectionTitle}>Orçamento & Alertas por Categoria</Text>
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
              <View key={catId} style={styles.categoryAnalysisCard}>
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
                  <View style={{ alignItems: 'flex-end', gap: 4 }}>
                    <Text style={styles.catAmount}>{formatBRL(spent)}</Text>
                    <TouchableOpacity onPress={() => openBudgetModal(catId, cat.category_name, planned)}>
                      <Text style={styles.editBudgetLink}>{planned > 0 ? 'Editar Meta' : 'Adicionar Meta'}</Text>
                    </TouchableOpacity>
                  </View>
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

      {/* Modal: Definir / Editar Orçamento */}
      <Modal visible={isBudgetModalVisible} transparent animationType="slide" onRequestClose={() => setIsBudgetModalVisible(false)}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalOverlay}
        >
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Definir Orçamento: {selectedCatForBudget?.name}</Text>
              <TouchableOpacity onPress={() => setIsBudgetModalVisible(false)}>
                <FontAwesome name="times" size={20} color={colors.textMuted} />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
              <Text style={styles.inputLabel}>Valor Planejado (R$) *</Text>
              <TextInput
                style={styles.modalInput}
                placeholder="0,00"
                placeholderTextColor={colors.textMuted}
                keyboardType="numeric"
                value={budgetInput}
                onChangeText={(val) => setBudgetInput(formatMoneyInput(val))}
              />

              <View style={styles.modalButtonsRow}>
                {selectedCatForBudget && budgets[selectedCatForBudget.id] > 0 && (
                  <TouchableOpacity style={styles.deleteButton} onPress={handleDeleteBudget}>
                    <Text style={styles.deleteButtonText}>Excluir</Text>
                  </TouchableOpacity>
                )}
                <TouchableOpacity style={styles.cancelButton} onPress={() => setIsBudgetModalVisible(false)}>
                  <Text style={styles.cancelButtonText}>Cancelar</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.saveButton} onPress={handleSaveBudget}>
                  <Text style={styles.saveButtonText}>Salvar</Text>
                </TouchableOpacity>
              </View>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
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
  editBudgetLink: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.primary,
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
  inputLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textSecondary,
    marginBottom: 6,
    marginTop: 10,
  },
  modalInput: {
    backgroundColor: colors.surfaceElevated,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.border,
    color: colors.textPrimary,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
  },
  modalButtonsRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 20,
    marginBottom: 10,
  },
  deleteButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 8,
    backgroundColor: 'rgba(239, 68, 68, 0.15)',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.expense,
  },
  deleteButtonText: {
    color: colors.expense,
    fontWeight: '600',
    fontSize: 14,
  },
  cancelButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 8,
    backgroundColor: colors.surfaceElevated,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
  },
  cancelButtonText: {
    color: colors.textMuted,
    fontWeight: '600',
    fontSize: 14,
  },
  saveButton: {
    flex: 2,
    paddingVertical: 12,
    borderRadius: 8,
    backgroundColor: colors.primary,
    alignItems: 'center',
  },
  saveButtonText: {
    color: colors.white,
    fontWeight: '700',
    fontSize: 14,
  },
});
