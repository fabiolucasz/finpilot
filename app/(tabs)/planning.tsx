// app/(tabs)/planning.tsx
import React, { useState, useMemo, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Modal, TextInput, ActivityIndicator, Platform, KeyboardAvoidingView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { FontAwesome } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { colors, spacing, typography, radii } from '../../src/constants/theme';
import { Card } from '../../src/components/ui/Card';
import { useTransactions } from '../../src/hooks/useTransactions';
import { useAccounts, type FinancialAccount } from '../../src/hooks/useAccounts';
import { centsToMoneyInput, moneyInputToCents, formatMoneyInput } from '../../src/utils/money';

export default function PlanningScreen() {
  const now = new Date();
  const [currentYear, setCurrentYear] = useState(now.getFullYear());
  const [currentMonth, setCurrentMonth] = useState(now.getMonth()); // 0-indexed
  const [filterType, setFilterType] = useState<'ALL' | 'INCOME' | 'EXPENSE'>('ALL');

  // Category budgets state
  const [budgets, setBudgets] = useState<Record<string, number>>({});
  const [isBudgetModalVisible, setIsBudgetModalVisible] = useState(false);
  const [selectedCatForBudget, setSelectedCatForBudget] = useState<{ id: string; name: string } | null>(null);
  const [budgetInput, setBudgetInput] = useState('');

  const { data: allTransactions } = useTransactions();
  const { data: accounts } = useAccounts();

  useEffect(() => {
    AsyncStorage.getItem('finpilot_category_budgets').then((res) => {
      if (res) {
        try {
          setBudgets(JSON.parse(res));
        } catch {}
      }
    });
  }, []);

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
        <Text style={styles.title}>Planejamento & Análise</Text>
        <Text style={styles.subtitle}>Gerencie orçamentos por categoria, alertas e reservas financeiras</Text>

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

        {/* Category Budgets & Alerts */}
        <View style={styles.filterSectionHeader}>
          <Text style={styles.sectionTitle}>Orçamento & Alertas por Categoria</Text>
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
          categoryAnalysis.map((cat) => {
            const planned = budgets[cat.id] ?? 0;
            const spent = cat.amount;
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
              <Card key={cat.id} style={styles.categoryAnalysisCard}>
                <View style={styles.catHeader}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
                    <View style={[styles.catBadge, { backgroundColor: cat.color }]}>
                      <FontAwesome name={cat.icon as any} size={14} color={colors.white} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.catName} numberOfLines={1}>{cat.name}</Text>
                      <Text style={styles.catBudgetInfo}>
                        Planejado: {planned > 0 ? formatBRL(planned) : 'Não definido'}
                      </Text>
                    </View>
                  </View>
                  <View style={{ alignItems: 'flex-end', gap: 4 }}>
                    <Text style={styles.catAmount}>{formatBRL(spent)}</Text>
                    <TouchableOpacity onPress={() => openBudgetModal(cat.id, cat.name, planned)}>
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
              </Card>
            );
          })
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
  emptyCard: {
    padding: 20,
    alignItems: 'center',
  },
  emptyText: {
    color: colors.textMuted,
    fontSize: 13,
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
