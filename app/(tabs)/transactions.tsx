// app/(tabs)/transactions.tsx
import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  ActivityIndicator,
  FlatList,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Modal,
  TextInput,
  Alert,
  Platform,
  KeyboardAvoidingView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Swipeable } from 'react-native-gesture-handler';
import { FontAwesome } from '@expo/vector-icons';
import {
  useTransactions,
  useCategories,
  useCreateTransaction,
  useUpdateTransaction,
  useDeleteTransaction,
  useCreateCategory,
  useUpdateCategory,
  useDeleteCategory,
  type Transaction,
  type Category,
} from '../../src/hooks/useTransactions';
import { useAccounts } from '../../src/hooks/useAccounts';
import { colors } from '../../src/constants/theme';
import { Card } from '../../src/components/ui/Card';
import { centsToMoneyInput, moneyInputToCents, formatMoneyInput } from '../../src/utils/money';

type FilterType = 'ALL' | 'INCOME' | 'EXPENSE' | 'TRANSFER';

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

const CATEGORY_COLORS = [
  '#EF4444',
  '#F59E0B',
  '#10B981',
  '#3B82F6',
  '#8B5CF6',
  '#EC4899',
  '#14B8A6',
  '#6366F1',
  '#F97316',
  '#64748B',
];

export default function TransactionsScreen() {
  const [filterType, setFilterType] = useState<FilterType>('ALL');
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [showFilters, setShowFilters] = useState(false);

  // Date range filter - default to current month
  const now = new Date();
  const [currentMonth, setCurrentMonth] = useState(now.getMonth());
  const [currentYear, setCurrentYear] = useState(now.getFullYear());
  const [isDatePickerVisible, setIsDatePickerVisible] = useState(false);
  const [calendarMonth, setCalendarMonth] = useState(new Date(now.getFullYear(), now.getMonth(), 1));

  const getMonthRange = (year: number, month: number) => {
    const startDate = new Date(year, month, 1);
    const endDate = new Date(year, month + 1, 0);
    return {
      startDate: startDate.toISOString().split('T')[0],
      endDate: endDate.toISOString().split('T')[0],
    };
  };

  const { startDate, endDate } = getMonthRange(currentYear, currentMonth);

  // Modals state
  const [isTxModalVisible, setIsTxModalVisible] = useState(false);
  const [isCatModalVisible, setIsCatModalVisible] = useState(false);
  const [catFormVisible, setCatFormVisible] = useState(false);
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [categoryManagerMode, setCategoryManagerMode] = useState(false);
  const [isDeleteModalVisible, setIsDeleteModalVisible] = useState(false);
  const [isEditScopeModalVisible, setIsEditScopeModalVisible] = useState(false);

  // Editing transaction
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [deletingTx, setDeletingTx] = useState<Transaction | null>(null);
  const [editScope, setEditScope] = useState<'single' | 'future' | 'all'>('single');

  // Form states for Transaction
  const [txType, setTxType] = useState<'income' | 'expense' | 'transfer'>('expense');
  const [txAmount, setTxAmount] = useState('');
  const [txDescription, setTxDescription] = useState('');
  const [txCategoryId, setTxCategoryId] = useState<string | null>(null);
  const [txAccountId, setTxAccountId] = useState<string | null>(null);
  const [txDestinationAccountId, setTxDestinationAccountId] = useState<string | null>(null);
  const [txDate, setTxDate] = useState(new Date().toISOString().split('T')[0]);
  const [txNotes, setTxNotes] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  // Recurrence states
  const [recurrenceType, setRecurrenceType] = useState<'none' | 'daily' | 'weekly' | 'monthly' | 'yearly' | 'installments'>('none');
  const [recurrenceInterval, setRecurrenceInterval] = useState('1');
  const [recurrenceCount, setRecurrenceCount] = useState('');
  const [recurrenceEndDate, setRecurrenceEndDate] = useState('');
  const [totalInstallments, setTotalInstallments] = useState('');

  // Form states for Category
  const [catName, setCatName] = useState('');
  const [catType, setCatType] = useState<'income' | 'expense' | 'transfer'>('expense');
  const [catIcon, setCatIcon] = useState('tag');
  const [catColor, setCatColor] = useState('#3B82F6');
  const [catError, setCatError] = useState<string | null>(null);

  // Data fetching
  const {
    data: allTransactions,
    isLoading,
    isError,
    refetch,
  } = useTransactions();

  const { data: categories } = useCategories();
  const { data: accounts } = useAccounts();
  const availableMonthKeys = useMemo(
    () => [...new Set((allTransactions ?? []).map((transaction) => transaction.transaction_date.slice(0, 7)).filter(Boolean))].sort(),
    [allTransactions],
  );
  const currentMonthKey = `${currentYear}-${String(currentMonth + 1).padStart(2, '0')}`;
  const previousAvailableMonth = availableMonthKeys.filter((monthKey) => monthKey < currentMonthKey).pop();
  const nextAvailableMonth = availableMonthKeys.find((monthKey) => monthKey > currentMonthKey);

  const navigateToMonth = (monthKey: string) => {
    const [year, month] = monthKey.split('-').map(Number);
    setCurrentYear(year);
    setCurrentMonth(month - 1);
  };

  const openDatePicker = () => {
    const parsedDate = new Date(`${txDate}T12:00:00`);
    setCalendarMonth(new Date(parsedDate.getFullYear(), parsedDate.getMonth(), 1));
    setIsDatePickerVisible(true);
  };

  const selectCalendarDate = (day: number) => {
    const selectedDate = new Date(calendarMonth.getFullYear(), calendarMonth.getMonth(), day);
    const year = selectedDate.getFullYear();
    const month = String(selectedDate.getMonth() + 1).padStart(2, '0');
    const date = String(selectedDate.getDate()).padStart(2, '0');
    setTxDate(`${year}-${month}-${date}`);
    setIsDatePickerVisible(false);
  };

  const calendarCells = useMemo(() => {
    const firstWeekday = new Date(calendarMonth.getFullYear(), calendarMonth.getMonth(), 1).getDay();
    const daysInMonth = new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + 1, 0).getDate();
    return [...Array(firstWeekday).fill(null), ...Array.from({ length: daysInMonth }, (_, index) => index + 1)];
  }, [calendarMonth]);

  // Mutations
  const createTxMutation = useCreateTransaction();
  const updateTxMutation = useUpdateTransaction();
  const deleteTxMutation = useDeleteTransaction();
  const createCatMutation = useCreateCategory();
  const updateCatMutation = useUpdateCategory();
  const deleteCatMutation = useDeleteCategory();

  const transactions = useMemo(
    () => (allTransactions ?? [])
      .filter((transaction) => transaction.transaction_date >= startDate && transaction.transaction_date <= endDate)
      .filter((transaction) => filterType === 'ALL' || transaction.type === filterType.toLowerCase())
      .filter((transaction) => !selectedCategory || transaction.category_id === selectedCategory),
    [allTransactions, startDate, endDate, filterType, selectedCategory],
  );

  const formatBRL = (cents: number) => {
    return (cents / 100).toLocaleString('pt-BR', {
      style: 'currency',
      currency: 'BRL',
    });
  };

  const formatDate = (dateString: string) => {
    if (!dateString) return '';
    const parts = dateString.split('-');
    if (parts.length === 3) {
      return `${parts[2]}/${parts[1]}/${parts[0]}`;
    }
    return new Date(dateString).toLocaleDateString('pt-BR');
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

  const handlePreviousMonth = () => {
    if (previousAvailableMonth) navigateToMonth(previousAvailableMonth);
  };

  const handleNextMonth = () => {
    if (nextAvailableMonth) navigateToMonth(nextAvailableMonth);
  };

  const handleCurrentMonth = () => {
    const now = new Date();
    setCurrentMonth(now.getMonth());
    setCurrentYear(now.getFullYear());
  };

  const getMonthName = (month: number) => {
    const months = [
      'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
      'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
    ];
    return months[month];
  };

  const totalIncome = transactions
    .filter((t) => t.type === 'income')
    .reduce((sum, t) => sum + t.amount_cents, 0);

  const totalExpense = transactions
    .filter((t) => t.type === 'expense')
    .reduce((sum, t) => sum + t.amount_cents, 0);

  // Open modal for new transaction
  const handleOpenNewTx = () => {
    setEditingTx(null);
    setTxType('expense');
    setTxAmount('');
    setTxDescription('');
    setTxCategoryId(null);
    setTxAccountId(accounts && accounts.length > 0 ? accounts[0].id : null);
    setTxDate(new Date().toISOString().split('T')[0]);
    setTxNotes('');
    setFormError(null);
    setRecurrenceType('none');
    setRecurrenceInterval('1');
    setRecurrenceCount('');
    setRecurrenceEndDate('');
    setTotalInstallments('');
    setIsTxModalVisible(true);
  };

  // Open modal for editing transaction
  const handleOpenEditTx = (tx: Transaction) => {
    setEditingTx(tx);
    setTxType(tx.type);
    setTxAmount(centsToMoneyInput(tx.amount_cents));
    setTxDescription(tx.description);
    setTxCategoryId(tx.category_id || null);
    setTxAccountId(tx.account_id || (accounts && accounts.length > 0 ? accounts[0].id : null));
    setTxDate(tx.transaction_date);
    setTxNotes(tx.notes || '');
    setFormError(null);
    setRecurrenceType((tx.recurrence_type as any) || 'none');
    setRecurrenceInterval(tx.recurrence_interval?.toString() || '1');
    setRecurrenceCount(tx.recurrence_count?.toString() || '');
    setRecurrenceEndDate(tx.recurrence_end_date || '');
    setTotalInstallments(tx.total_installments?.toString() || '');
    setIsTxModalVisible(true);
  };

  // Confirm delete transaction
  const handleOpenDeleteTx = (tx: Transaction) => {
    setDeletingTx(tx);
    setIsDeleteModalVisible(true);
  };

  const isDeletingRecurringTx = Boolean(deletingTx?.recurrence_type || deletingTx?.parent_transaction_id);

  // Save Transaction
  const handleSaveTransaction = async () => {
    if (!txDescription.trim()) {
      setFormError('Informe a descrição do lançamento.');
      return;
    }

    const cleanAmount = txAmount.replace(/\./g, '').replace(',', '.');
    const numericAmount = parseFloat(cleanAmount);
    if (isNaN(numericAmount) || numericAmount <= 0) {
      setFormError('Informe um valor válido maior que zero.');
      return;
    }

    // Validation for transfers
    if (txType === 'transfer') {
      if (!txAccountId) {
        setFormError('Selecione a conta de origem.');
        return;
      }
      if (!txDestinationAccountId) {
        setFormError('Selecione a conta de destino.');
        return;
      }
      if (txAccountId === txDestinationAccountId) {
        setFormError('As contas de origem e destino devem ser diferentes.');
        return;
      }
    }

    // Validation for installments
    if (recurrenceType === 'installments' && (!totalInstallments || parseInt(totalInstallments) < 2)) {
      setFormError('Para parcelamento, informe pelo menos 2 parcelas.');
      return;
    }

    // Validation for recurrence count
    if (recurrenceType !== 'none' && recurrenceType !== 'installments' && (!recurrenceCount || parseInt(recurrenceCount) < 2)) {
      setFormError('Para recorrência, informe pelo menos 2 ocorrências.');
      return;
    }

    // Show edit scope modal if editing a recurring transaction
    if (editingTx && (editingTx.recurrence_type || editingTx.parent_transaction_id)) {
      setIsEditScopeModalVisible(true);
      return;
    }

    await executeSaveTransaction();
  };

  const executeSaveTransaction = async (scope: 'single' | 'future' | 'all' = 'single') => {
    const cleanAmount = txAmount.replace(/\./g, '').replace(',', '.');
    const numericAmount = parseFloat(cleanAmount);
    const amount_cents = Math.round(numericAmount * 100);

    try {
      const recurrenceData = recurrenceType !== 'none' ? {
        recurrence_type: recurrenceType,
        recurrence_interval: parseInt(recurrenceInterval) || 1,
        recurrence_count: recurrenceType === 'installments' ? undefined : (parseInt(recurrenceCount) || undefined),
        recurrence_end_date: recurrenceEndDate || undefined,
        total_installments: recurrenceType === 'installments' ? (parseInt(totalInstallments) || undefined) : undefined,
      } : {};

      if (editingTx) {
        await updateTxMutation.mutateAsync({
          id: editingTx.id,
          data: {
            description: txDescription.trim(),
            amount_cents,
            type: txType,
            category_id: txCategoryId || undefined,
            account_id: txAccountId || undefined,
            ...(txType === 'transfer' && txDestinationAccountId ? { destination_account_id: txDestinationAccountId } : {}),
            transaction_date: txDate,
            notes: txNotes.trim() || undefined,
            ...recurrenceData,
            edit_scope: scope,
          },
        });
      } else {
        await createTxMutation.mutateAsync({
          description: txDescription.trim(),
          amount_cents,
          type: txType,
          category_id: txCategoryId || undefined,
          account_id: txAccountId || undefined,
          ...(txType === 'transfer' && txDestinationAccountId ? { destination_account_id: txDestinationAccountId } : {}),
          transaction_date: txDate,
          notes: txNotes.trim() || undefined,
          ...recurrenceData,
        });
      }
      setIsTxModalVisible(false);
      setIsEditScopeModalVisible(false);
    } catch (err: any) {
      console.error('Failed to save transaction:', err);
      const apiMessage = err.response?.data?.message;
      const firebaseCode = typeof err.code === 'string' ? err.code : null;
      const errorMessage = typeof err.message === 'string' ? err.message : null;
      const details = [firebaseCode, errorMessage].filter(Boolean).join(': ');
      setFormError(apiMessage || details || 'Erro ao salvar transação.');
    }
  };

  // Execute Delete
  const handleConfirmDelete = async (scope: 'single' | 'future' | 'all' = 'single') => {
    if (!deletingTx) return;
    try {
      await deleteTxMutation.mutateAsync({ id: deletingTx.id, scope });
      setIsDeleteModalVisible(false);
      setDeletingTx(null);
    } catch (err: any) {
      Alert.alert('Erro', 'Não foi possível excluir o lançamento.');
    }
  };

  const openCategoryManager = () => {
    setEditingCategory(null);
    setCategoryManagerMode(true);
    setCatFormVisible(false);
    setCatError(null);
    setIsCatModalVisible(true);
  };

  const openCategoryForm = (category?: Category) => {
    setEditingCategory(category ?? null);
    setCatName(category?.name ?? '');
    setCatType(category?.type ?? 'expense');
    setCatIcon(category?.icon ?? 'tag');
    setCatColor(category?.color ?? '#3B82F6');
    setCatError(null);
    setCatFormVisible(true);
  };

  const handleDeleteCategory = (category: Category) => {
    const remove = async () => {
      try {
        await deleteCatMutation.mutateAsync(category.id);
        if (selectedCategory === category.id) setSelectedCategory(null);
        if (txCategoryId === category.id) setTxCategoryId(null);
      } catch {
        Alert.alert('Erro', 'Não foi possível excluir a categoria.');
      }
    };
    if (typeof globalThis.confirm === 'function') {
      if (globalThis.confirm('Excluir a categoria ' + category.name + '?')) void remove();
    } else {
      Alert.alert('Excluir categoria?', 'Deseja excluir ' + category.name + '?', [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Excluir', style: 'destructive', onPress: () => void remove() },
      ]);
    }
  };

  // Save Category
  const handleSaveCategory = async () => {
    if (!catName.trim()) {
      setCatError('Informe o nome da categoria.');
      return;
    }

    try {
      let savedCategory: Category | undefined;
      if (editingCategory) {
        await updateCatMutation.mutateAsync({
          id: editingCategory.id,
          data: { name: catName.trim(), type: catType, icon: catIcon, color: catColor },
        });
        savedCategory = { ...editingCategory, name: catName.trim(), type: catType, icon: catIcon, color: catColor };
      } else {
        savedCategory = await createCatMutation.mutateAsync({
          name: catName.trim(),
          type: catType,
          icon: catIcon,
          color: catColor,
        });
      }
      setCatError(null);
      if (categoryManagerMode) {
        setCatFormVisible(false);
        setEditingCategory(null);
      } else {
        setIsCatModalVisible(false);
        if (isTxModalVisible && savedCategory) setTxCategoryId(savedCategory.id);
      }
    } catch (err: any) {
      const msg = err.response?.data?.message || 'Erro ao criar categoria.';
      setCatError(msg);
    }
  };

  const renderRightActions = (item: Transaction, swipeableRef: any) => (
    <View style={styles.swipeActionsContainer}>
      <TouchableOpacity
        style={styles.swipeEditButton}
        onPress={() => {
          swipeableRef?.close();
          handleOpenEditTx(item);
        }}
      >
        <FontAwesome name="pencil" size={16} color={colors.white} />
        <Text style={styles.swipeActionText}>Editar</Text>
      </TouchableOpacity>
      <TouchableOpacity
        style={styles.swipeDeleteButton}
        onPress={() => {
          swipeableRef?.close();
          handleOpenDeleteTx(item);
        }}
      >
        <FontAwesome name="trash" size={16} color={colors.white} />
        <Text style={styles.swipeActionText}>Excluir</Text>
      </TouchableOpacity>
    </View>
  );

  const renderItem = ({ item }: { item: Transaction }) => {
    let rowRef: any = null;
    return (
      <Swipeable
        ref={(ref) => { rowRef = ref; }}
        renderRightActions={() => renderRightActions(item, rowRef)}
        friction={2}
        rightThreshold={40}
      >
        <Card style={styles.transactionCard}>
          <View style={styles.transactionHeader}>
            <View
              style={[
                styles.iconContainer,
                { backgroundColor: item.category_color ? `${item.category_color}25` : colors.surfaceElevated },
              ]}
            >
              <FontAwesome
                name={(item.category_icon as any) || getIconForType(item.type) as any}
                size={18}
                color={item.category_color || colors.primary}
              />
            </View>

            <View style={styles.transactionInfo}>
              <View style={styles.transactionDescriptionRow}>
                <Text style={styles.transactionDescription}>{item.description}</Text>
                {(item.recurrence_type || item.parent_transaction_id) && (
                  <FontAwesome
                    name={item.recurrence_type === 'installments' ? 'clone' : 'repeat'}
                    size={12}
                    color={colors.info}
                    style={styles.recurrenceIcon}
                  />
                )}
              </View>
              <Text style={styles.transactionMeta}>
                {item.category_name || 'Sem categoria'} • {item.account_name || 'Carteira'} •{' '}
                {formatDate(item.transaction_date)}
                {item.installment_number && item.total_installments && (
                  ` • ${item.installment_number}/${item.total_installments}`
                )}
              </Text>
            </View>

            <View style={styles.transactionActions}>
              <Text style={[styles.transactionAmount, { color: getColorForType(item.type) }]}>
                {item.type === 'income' ? '+' : item.type === 'expense' ? '-' : ''}
                {formatBRL(item.amount_cents)}
              </Text>
            </View>
          </View>
        </Card>
      </Swipeable>
    );
  };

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
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView style={styles.scrollView} showsVerticalScrollIndicator={false}>
        {/* Top Header with title and buttons */}
        <View style={styles.header}>
          <View>
            <Text style={styles.pageTitle}>Transações</Text>
            <Text style={styles.pageSubtitle}>Gerencie suas receitas e despesas</Text>
          </View>
          <View style={styles.headerButtonsRow}>
            <TouchableOpacity
              style={styles.secondaryButton}
              onPress={openCategoryManager}
            >
              <FontAwesome name="folder-open" size={14} color={colors.textPrimary} />
              <Text style={styles.secondaryButtonText}>Categorias</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.primaryButton} onPress={handleOpenNewTx}>
              <FontAwesome name="plus" size={14} color={colors.white} />
              <Text style={styles.primaryButtonText}>Novo Lançamento</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Month Navigation */}
        <View style={styles.monthNavigation}>
          <TouchableOpacity
            style={[styles.monthNavButton, !previousAvailableMonth && styles.monthNavButtonDisabled]}
            onPress={handlePreviousMonth}
            disabled={!previousAvailableMonth}
            accessibilityLabel="Mês anterior com lançamentos"
          >
            <FontAwesome name="chevron-left" size={16} color={previousAvailableMonth ? colors.textPrimary : colors.textMuted} />
          </TouchableOpacity>
          <TouchableOpacity style={styles.monthNavCenter} onPress={handleCurrentMonth}>
            <Text style={styles.monthNavText}>{getMonthName(currentMonth)} {currentYear}</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.monthNavButton, !nextAvailableMonth && styles.monthNavButtonDisabled]}
            onPress={handleNextMonth}
            disabled={!nextAvailableMonth}
            accessibilityLabel="Próximo mês com lançamentos"
          >
            <FontAwesome name="chevron-right" size={16} color={nextAvailableMonth ? colors.textPrimary : colors.textMuted} />
          </TouchableOpacity>
        </View>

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
        <View style={styles.categoryFilterContainer}>
          <TouchableOpacity
            style={styles.categoryFilterToggle}
            onPress={() => setShowFilters(!showFilters)}
          >
            <FontAwesome name="filter" size={16} color={colors.textMuted} />
            <Text style={styles.categoryFilterToggleText}>
              {selectedCategory
                ? `Categoria: ${categories?.find((c) => c.id === selectedCategory)?.name || 'Selecionada'}`
                : 'Filtrar por categoria'}
            </Text>
            <FontAwesome
              name={showFilters ? 'chevron-up' : 'chevron-down'}
              size={14}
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
              {categories &&
                categories.map((cat) => (
                  <TouchableOpacity
                    key={cat.id}
                    style={[
                      styles.categoryChip,
                      selectedCategory === cat.id && styles.categoryChipActive,
                      { borderColor: cat.color },
                    ]}
                    onPress={() => setSelectedCategory(cat.id)}
                  >
                    <FontAwesome
                      name={(cat.icon as any) || 'tag'}
                      size={12}
                      color={selectedCategory === cat.id ? colors.primary : cat.color || colors.textMuted}
                    />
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

        {/* Transactions List */}
        {transactions.length === 0 ? (
          <View style={styles.emptyContainer}>
            <FontAwesome name="inbox" size={56} color={colors.textMuted} />
            <Text style={styles.emptyTitle}>Nenhum lançamento encontrado</Text>
            <Text style={styles.emptySubtitle}>
              Toque em "Novo Lançamento" para cadastrar sua primeira despesa ou receita.
            </Text>
            <TouchableOpacity style={styles.primaryButton} onPress={handleOpenNewTx}>
              <FontAwesome name="plus" size={14} color={colors.white} />
              <Text style={styles.primaryButtonText}>Adicionar Lançamento</Text>
            </TouchableOpacity>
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

      {/* MODAL: Nova / Editar Transação */}
      <Modal visible={isTxModalVisible} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {editingTx ? 'Editar Lançamento' : 'Novo Lançamento'}
              </Text>
              <TouchableOpacity onPress={() => setIsTxModalVisible(false)}>
                <FontAwesome name="times" size={20} color={colors.textMuted} />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} style={styles.modalScroll}>
              {/* Type Switcher */}
              <View style={styles.typeSelectorContainer}>
                <TouchableOpacity
                  style={[styles.typeButton, txType === 'expense' && styles.typeButtonExpenseActive]}
                  onPress={() => setTxType('expense')}
                >
                  <FontAwesome
                    name="arrow-up"
                    size={14}
                    color={txType === 'expense' ? colors.white : colors.expense}
                  />
                  <Text
                    style={[
                      styles.typeButtonText,
                      txType === 'expense' && styles.typeButtonTextActive,
                    ]}
                  >
                    Despesa
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.typeButton, txType === 'income' && styles.typeButtonIncomeActive]}
                  onPress={() => setTxType('income')}
                >
                  <FontAwesome
                    name="arrow-down"
                    size={14}
                    color={txType === 'income' ? colors.white : colors.income}
                  />
                  <Text
                    style={[
                      styles.typeButtonText,
                      txType === 'income' && styles.typeButtonTextActive,
                    ]}
                  >
                    Receita
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.typeButton, txType === 'transfer' && styles.typeButtonTransferActive]}
                  onPress={() => setTxType('transfer')}
                >
                  <FontAwesome
                    name="arrow-right"
                    size={14}
                    color={txType === 'transfer' ? colors.white : colors.primary}
                  />
                  <Text
                    style={[
                      styles.typeButtonText,
                      txType === 'transfer' && styles.typeButtonTextActive,
                    ]}
                  >
                    Transferência
                  </Text>
                </TouchableOpacity>
              </View>

              {/* Amount */}
              <Text style={styles.inputLabel}>Valor (R$)</Text>
              <TextInput
                style={styles.modalInput}
                placeholder="0,00"
                placeholderTextColor={colors.textMuted}
                keyboardType="numeric"
                value={txAmount}
                onChangeText={(value) => setTxAmount(formatMoneyInput(value))}
              />

              {/* Description */}
              <Text style={styles.inputLabel}>Descrição *</Text>
              <TextInput
                style={styles.modalInput}
                placeholder="Ex: Supermercado, Almoço, Salário..."
                placeholderTextColor={colors.textMuted}
                value={txDescription}
                onChangeText={setTxDescription}
              />

              {/* Date */}
              <Text style={styles.inputLabel}>Data do lançamento</Text>
              <TouchableOpacity style={styles.datePickerButton} onPress={openDatePicker}>
                <FontAwesome name="calendar" size={16} color={colors.primary} />
                <Text style={styles.datePickerButtonText}>{formatDate(txDate)}</Text>
                <FontAwesome name="chevron-down" size={12} color={colors.textMuted} />
              </TouchableOpacity>

              {/* Category Selection - Hide for transfers */}
              {txType !== 'transfer' && (
                <>
                  <View style={styles.labelWithAction}>
                    <Text style={styles.inputLabel}>Categoria</Text>
                    <TouchableOpacity
                      onPress={() => {
                        setCategoryManagerMode(false);
                        openCategoryForm();
                        setCatType(txType === 'income' ? 'income' : 'expense');
                        setIsCatModalVisible(true);
                      }}
                    >
                      <Text style={styles.linkText}>+ Criar Categoria</Text>
                    </TouchableOpacity>
                  </View>

                  <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipRow}>
                    <TouchableOpacity
                      style={[styles.chipItem, !txCategoryId && styles.chipItemActive]}
                      onPress={() => setTxCategoryId(null)}
                    >
                      <Text style={[styles.chipText, !txCategoryId && styles.chipTextActive]}>
                        Sem Categoria
                      </Text>
                    </TouchableOpacity>
                    {categories &&
                      categories
                        .filter((c) => c.type === txType || c.type === 'transfer')
                        .map((cat) => (
                          <TouchableOpacity
                            key={cat.id}
                            style={[
                              styles.chipItem,
                              txCategoryId === cat.id && styles.chipItemActive,
                              { borderColor: cat.color },
                            ]}
                            onPress={() => setTxCategoryId(cat.id)}
                          >
                            <FontAwesome
                              name={(cat.icon as any) || 'tag'}
                              size={12}
                              color={txCategoryId === cat.id ? colors.primary : cat.color}
                            />
                            <Text
                          style={[
                            styles.chipText,
                            txCategoryId === cat.id && styles.chipTextActive,
                          ]}
                        >
                          {cat.name}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </ScrollView>
                </>
              )}

              {/* Account Selection */}
              {accounts && accounts.length > 0 && (
                <>
                  <Text style={styles.inputLabel}>Conta / Carteira</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipRow}>
                    {accounts.map((acc) => (
                      <TouchableOpacity
                        key={acc.id}
                        style={[
                          styles.chipItem,
                          txAccountId === acc.id && styles.chipItemActive,
                        ]}
                        onPress={() => setTxAccountId(acc.id)}
                      >
                        <FontAwesome
                          name="bank"
                          size={12}
                          color={txAccountId === acc.id ? colors.primary : colors.textMuted}
                        />
                        <Text
                          style={[
                            styles.chipText,
                            txAccountId === acc.id && styles.chipTextActive,
                          ]}
                        >
                          {acc.name}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </ScrollView>
                </>
              )}

              {/* Destination Account Selection - Only for transfers */}
              {txType === 'transfer' && accounts && accounts.length > 0 && (
                <>
                  <Text style={styles.inputLabel}>Conta de Destino</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipRow}>
                    {accounts.map((acc) => (
                      <TouchableOpacity
                        key={acc.id}
                        style={[
                          styles.chipItem,
                          txDestinationAccountId === acc.id && styles.chipItemActive,
                        ]}
                        onPress={() => setTxDestinationAccountId(acc.id)}
                        disabled={txAccountId === acc.id}
                      >
                        <FontAwesome
                          name="bank"
                          size={12}
                          color={txDestinationAccountId === acc.id ? colors.primary : colors.textMuted}
                        />
                        <Text
                          style={[
                            styles.chipText,
                            txDestinationAccountId === acc.id && styles.chipTextActive,
                          ]}
                        >
                          {acc.name}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </ScrollView>
                </>
              )}

              {/* Recurrence Selection */}
              <Text style={styles.inputLabel}>Recorrência</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipRow}>
                <TouchableOpacity
                  style={[styles.chipItem, recurrenceType === 'none' && styles.chipItemActive]}
                  onPress={() => setRecurrenceType('none')}
                >
                  <Text style={[styles.chipText, recurrenceType === 'none' && styles.chipTextActive]}>
                    Único
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.chipItem, recurrenceType === 'daily' && styles.chipItemActive]}
                  onPress={() => setRecurrenceType('daily')}
                >
                  <Text style={[styles.chipText, recurrenceType === 'daily' && styles.chipTextActive]}>
                    Diário
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.chipItem, recurrenceType === 'weekly' && styles.chipItemActive]}
                  onPress={() => setRecurrenceType('weekly')}
                >
                  <Text style={[styles.chipText, recurrenceType === 'weekly' && styles.chipTextActive]}>
                    Semanal
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.chipItem, recurrenceType === 'monthly' && styles.chipItemActive]}
                  onPress={() => setRecurrenceType('monthly')}
                >
                  <Text style={[styles.chipText, recurrenceType === 'monthly' && styles.chipTextActive]}>
                    Mensal
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.chipItem, recurrenceType === 'yearly' && styles.chipItemActive]}
                  onPress={() => setRecurrenceType('yearly')}
                >
                  <Text style={[styles.chipText, recurrenceType === 'yearly' && styles.chipTextActive]}>
                    Anual
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.chipItem, recurrenceType === 'installments' && styles.chipItemActive]}
                  onPress={() => setRecurrenceType('installments')}
                >
                  <Text style={[styles.chipText, recurrenceType === 'installments' && styles.chipTextActive]}>
                    Parcelado
                  </Text>
                </TouchableOpacity>
              </ScrollView>

              {recurrenceType !== 'none' && (
                <>
                  {recurrenceType === 'installments' ? (
                    <>
                      <Text style={styles.inputLabel}>Número de Parcelas</Text>
                      <TextInput
                        style={styles.modalInput}
                        placeholder="Ex: 12"
                        placeholderTextColor={colors.textMuted}
                        value={totalInstallments}
                        onChangeText={setTotalInstallments}
                        keyboardType="numeric"
                      />
                    </>
                  ) : (
                    <>
                      <Text style={styles.inputLabel}>Número de Ocorrências</Text>
                      <TextInput
                        style={styles.modalInput}
                        placeholder="Ex: 12"
                        placeholderTextColor={colors.textMuted}
                        value={recurrenceCount}
                        onChangeText={setRecurrenceCount}
                        keyboardType="numeric"
                      />
                    </>
                  )}

                  <Text style={styles.inputLabel}>Intervalo (em {recurrenceType === 'daily' ? 'dias' : recurrenceType === 'weekly' ? 'semanas' : recurrenceType === 'yearly' ? 'anos' : 'meses'})</Text>
                  <TextInput
                    style={styles.modalInput}
                    placeholder="Ex: 1"
                    placeholderTextColor={colors.textMuted}
                    value={recurrenceInterval}
                    onChangeText={setRecurrenceInterval}
                    keyboardType="numeric"
                  />

                  <Text style={styles.inputLabel}>Data Final (opcional)</Text>
                  <TextInput
                    style={styles.modalInput}
                    placeholder="2026-12-31"
                    placeholderTextColor={colors.textMuted}
                    value={recurrenceEndDate}
                    onChangeText={setRecurrenceEndDate}
                  />
                </>
              )}

              {/* Notes */}
              <Text style={styles.inputLabel}>Observações (opcional)</Text>
              <TextInput
                style={[styles.modalInput, styles.notesInput]}
                placeholder="Anotações adicionais..."
                placeholderTextColor={colors.textMuted}
                multiline
                numberOfLines={2}
                value={txNotes}
                onChangeText={setTxNotes}
              />

              {formError ? <Text style={styles.errorBanner}>{formError}</Text> : null}

              <View style={styles.modalButtonsRow}>
                <TouchableOpacity
                  style={styles.cancelButton}
                  onPress={() => setIsTxModalVisible(false)}
                >
                  <Text style={styles.cancelButtonText}>Cancelar</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.saveButton}
                  onPress={handleSaveTransaction}
                  disabled={createTxMutation.isPending || updateTxMutation.isPending}
                >
                  {createTxMutation.isPending || updateTxMutation.isPending ? (
                    <ActivityIndicator size="small" color={colors.white} />
                  ) : (
                    <Text style={styles.saveButtonText}>
                      {editingTx ? 'Salvar Alterações' : 'Adicionar'}
                    </Text>
                  )}
                </TouchableOpacity>
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* MODAL: Calendário da data do lançamento */}
      <Modal visible={isDatePickerVisible} transparent animationType="fade" onRequestClose={() => setIsDatePickerVisible(false)}>
        <View style={styles.calendarOverlay}>
          <View style={styles.calendarModal}>
            <View style={styles.calendarHeader}>
              <TouchableOpacity
                style={styles.calendarMonthButton}
                onPress={() => setCalendarMonth((month) => new Date(month.getFullYear(), month.getMonth() - 1, 1))}
              >
                <FontAwesome name="chevron-left" size={14} color={colors.textPrimary} />
              </TouchableOpacity>
              <Text style={styles.calendarMonthTitle}>
                {calendarMonth.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })}
              </Text>
              <TouchableOpacity
                style={styles.calendarMonthButton}
                onPress={() => setCalendarMonth((month) => new Date(month.getFullYear(), month.getMonth() + 1, 1))}
              >
                <FontAwesome name="chevron-right" size={14} color={colors.textPrimary} />
              </TouchableOpacity>
            </View>
            <View style={styles.calendarGrid}>
              {['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'].map((weekday) => (
                <Text key={weekday} style={styles.calendarWeekday}>{weekday}</Text>
              ))}
              {calendarCells.map((day, index) => {
                if (day === null) return <View key={`empty-${index}`} style={styles.calendarEmptyDay} />;
                const selectedDate = `${calendarMonth.getFullYear()}-${String(calendarMonth.getMonth() + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
                const isSelected = selectedDate === txDate;
                return (
                  <TouchableOpacity
                    key={selectedDate}
                    style={[styles.calendarDay, isSelected && styles.calendarDaySelected]}
                    onPress={() => selectCalendarDate(day)}
                  >
                    <Text style={[styles.calendarDayText, isSelected && styles.calendarDayTextSelected]}>{day}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
            <TouchableOpacity style={styles.calendarCancelButton} onPress={() => setIsDatePickerVisible(false)}>
              <Text style={styles.cancelButtonText}>Cancelar</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* MODAL: Nova Categoria */}
      <Modal visible={isCatModalVisible} transparent animationType="fade" onRequestClose={() => setIsCatModalVisible(false)}>
        <View style={styles.categoryModalOverlay}>
          <View style={styles.categoryModalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>{catFormVisible ? (editingCategory ? 'Editar Categoria' : 'Nova Categoria') : 'Categorias'}</Text>
              <TouchableOpacity onPress={() => setIsCatModalVisible(false)}>
                <FontAwesome name="times" size={20} color={colors.textMuted} />
              </TouchableOpacity>
            </View>

            {catFormVisible ? (
            <ScrollView showsVerticalScrollIndicator={false} style={styles.modalScroll}>
              <Text style={styles.inputLabel}>Nome da Categoria *</Text>
              <TextInput
                style={styles.modalInput}
                placeholder="Ex: Freelance, Academia, Assinatura..."
                placeholderTextColor={colors.textMuted}
                value={catName}
                onChangeText={setCatName}
              />

              <Text style={styles.inputLabel}>Tipo</Text>
              <View style={styles.typeSelectorContainer}>
                <TouchableOpacity
                  style={[styles.typeButton, catType === 'expense' && styles.typeButtonExpenseActive]}
                  onPress={() => setCatType('expense')}
                >
                  <Text
                    style={[
                      styles.typeButtonText,
                      catType === 'expense' && styles.typeButtonTextActive,
                    ]}
                  >
                    Despesa
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.typeButton, catType === 'income' && styles.typeButtonIncomeActive]}
                  onPress={() => setCatType('income')}
                >
                  <Text
                    style={[
                      styles.typeButtonText,
                      catType === 'income' && styles.typeButtonTextActive,
                    ]}
                  >
                    Receita
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.typeButton, catType === 'transfer' && styles.typeButtonTransferActive]}
                  onPress={() => setCatType('transfer')}
                >
                  <Text style={[styles.typeButtonText, catType === 'transfer' && styles.typeButtonTextActive]}>
                    Transferência
                  </Text>
                </TouchableOpacity>
              </View>

              <Text style={styles.inputLabel}>Ícone</Text>
              <View style={styles.iconGrid}>
                {CATEGORY_ICONS.map((iconName) => (
                  <TouchableOpacity
                    key={iconName}
                    style={[styles.iconChoice, catIcon === iconName && styles.iconChoiceActive]}
                    onPress={() => setCatIcon(iconName)}
                  >
                    <FontAwesome
                      name={iconName as any}
                      size={18}
                      color={catIcon === iconName ? colors.primary : colors.textPrimary}
                    />
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={styles.inputLabel}>Cor</Text>
              <View style={styles.colorGrid}>
                {CATEGORY_COLORS.map((hex) => (
                  <TouchableOpacity
                    key={hex}
                    style={[
                      styles.colorChoice,
                      { backgroundColor: hex },
                      catColor === hex && styles.colorChoiceActive,
                    ]}
                    onPress={() => setCatColor(hex)}
                  />
                ))}
              </View>

              {catError ? <Text style={styles.errorBanner}>{catError}</Text> : null}

              <View style={styles.modalButtonsRow}>
                <TouchableOpacity
                  style={styles.cancelButton}
                  onPress={() => categoryManagerMode ? setCatFormVisible(false) : setIsCatModalVisible(false)}
                >
                  <Text style={styles.cancelButtonText}>Cancelar</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.saveButton}
                  onPress={handleSaveCategory}
                  disabled={createCatMutation.isPending || updateCatMutation.isPending}
                >
                  {createCatMutation.isPending || updateCatMutation.isPending ? (
                    <ActivityIndicator size="small" color={colors.white} />
                  ) : (
                    <Text style={styles.saveButtonText}>{editingCategory ? 'Salvar Alterações' : 'Criar Categoria'}</Text>
                  )}
                </TouchableOpacity>
              </View>
            </ScrollView>
            ) : (
              <View style={styles.categoryManager}>
                <ScrollView style={styles.modalScroll} showsVerticalScrollIndicator={false}>
                  {categories?.map((category) => (
                    <View key={category.id} style={styles.categoryManagerRow}>
                      <View style={[styles.categoryManagerIcon, { backgroundColor: category.color + '25' }]}>
                        <FontAwesome name={category.icon as any} size={15} color={category.color} />
                      </View>
                      <View style={styles.categoryManagerInfo}>
                        <Text style={styles.categoryManagerName}>{category.name}</Text>
                        <Text style={styles.categoryManagerType}>{category.type === 'income' ? 'Receita' : category.type === 'transfer' ? 'Transferência' : 'Despesa'}</Text>
                      </View>
                      <TouchableOpacity onPress={() => openCategoryForm(category)} accessibilityLabel="Editar categoria">
                        <FontAwesome name="pencil" size={15} color={colors.primary} />
                      </TouchableOpacity>
                      {!category.is_system_default && (
                        <TouchableOpacity onPress={() => handleDeleteCategory(category)} accessibilityLabel="Excluir categoria">
                          <FontAwesome name="trash" size={15} color={colors.expense} />
                        </TouchableOpacity>
                      )}
                    </View>
                  ))}
                </ScrollView>
                <TouchableOpacity style={styles.saveButton} onPress={() => openCategoryForm()}>
                  <Text style={styles.saveButtonText}>Nova Categoria</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        </View>
      </Modal>

      {/* MODAL: Confirmar Exclusão */}
      <Modal visible={isDeleteModalVisible} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.deleteDialog}>
            <FontAwesome name="exclamation-triangle" size={36} color={colors.expense} />
            <Text style={styles.deleteTitle}>
              {isDeletingRecurringTx ? 'Excluir recorrência' : 'Excluir Lançamento?'}
            </Text>
            <Text style={styles.deleteMessage}>
              {isDeletingRecurringTx
                ? `"${deletingTx?.description}" faz parte de uma série. Escolha quais lançamentos excluir.`
                : `Tem certeza que deseja excluir "${deletingTx?.description}" no valor de ${deletingTx ? formatBRL(deletingTx.amount_cents) : ''}? O saldo da conta será recalculado automaticamente.`}
            </Text>

            {isDeletingRecurringTx ? (
              <View style={styles.deleteScopeOptions}>
                <TouchableOpacity
                  style={styles.deleteScopeButton}
                  onPress={() => handleConfirmDelete('single')}
                  disabled={deleteTxMutation.isPending}
                >
                  <Text style={styles.deleteScopeButtonText}>Excluir apenas essa</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.deleteScopeButton}
                  onPress={() => handleConfirmDelete('future')}
                  disabled={deleteTxMutation.isPending}
                >
                  <Text style={styles.deleteScopeButtonText}>Excluir essa e as seguintes</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.deleteScopeButton, styles.deleteScopeButtonDanger]}
                  onPress={() => handleConfirmDelete('all')}
                  disabled={deleteTxMutation.isPending}
                >
                  <Text style={[styles.deleteScopeButtonText, styles.deleteScopeButtonDangerText]}>
                    Excluir todas
                  </Text>
                </TouchableOpacity>
                {deleteTxMutation.isPending && <ActivityIndicator size="small" color={colors.primary} />}
                <TouchableOpacity
                  style={styles.deleteScopeCancel}
                  onPress={() => setIsDeleteModalVisible(false)}
                  disabled={deleteTxMutation.isPending}
                >
                  <Text style={styles.cancelButtonText}>Cancelar</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <View style={styles.modalButtonsRow}>
                <TouchableOpacity
                  style={styles.cancelButton}
                  onPress={() => setIsDeleteModalVisible(false)}
                >
                  <Text style={styles.cancelButtonText}>Cancelar</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.deleteConfirmButton}
                  onPress={() => handleConfirmDelete('single')}
                  disabled={deleteTxMutation.isPending}
                >
                  {deleteTxMutation.isPending ? (
                    <ActivityIndicator size="small" color={colors.white} />
                  ) : (
                    <Text style={styles.deleteConfirmText}>Excluir</Text>
                  )}
                </TouchableOpacity>
              </View>
            )}
          </View>
        </View>
      </Modal>

      {/* Edit Scope Modal */}
      <Modal visible={isEditScopeModalVisible} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Editar Recorrência</Text>
              <TouchableOpacity onPress={() => setIsEditScopeModalVisible(false)}>
                <FontAwesome name="times" size={20} color={colors.textMuted} />
              </TouchableOpacity>
            </View>
            <Text style={styles.editScopeSubtitle}>
              Este lançamento faz parte de uma série. O que deseja editar?
            </Text>
            <TouchableOpacity
              style={styles.editScopeOption}
              onPress={() => {
                setEditScope('single');
                executeSaveTransaction('single');
              }}
            >
              <FontAwesome name="edit" size={20} color={colors.primary} />
              <View style={styles.editScopeOptionText}>
                <Text style={styles.editScopeOptionTitle}>Apenas este</Text>
                <Text style={styles.editScopeOptionDesc}>Edita apenas este lançamento</Text>
              </View>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.editScopeOption}
              onPress={() => {
                setEditScope('future');
                executeSaveTransaction('future');
              }}
            >
              <FontAwesome name="arrow-right" size={20} color={colors.info} />
              <View style={styles.editScopeOptionText}>
                <Text style={styles.editScopeOptionTitle}>Este e os futuros</Text>
                <Text style={styles.editScopeOptionDesc}>Edita este e todos os lançamentos posteriores</Text>
              </View>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.editScopeOption}
              onPress={() => {
                setEditScope('all');
                executeSaveTransaction('all');
              }}
            >
              <FontAwesome name="clone" size={20} color={colors.warning} />
              <View style={styles.editScopeOptionText}>
                <Text style={styles.editScopeOptionTitle}>Todos da série</Text>
                <Text style={styles.editScopeOptionDesc}>Edita todos os lançamentos desta recorrência</Text>
              </View>
            </TouchableOpacity>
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
  swipeActionsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
    marginLeft: 8,
    borderRadius: 8,
    overflow: 'hidden',
  },
  swipeEditButton: {
    backgroundColor: colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
    width: 65,
    height: '100%',
    paddingHorizontal: 8,
  },
  swipeDeleteButton: {
    backgroundColor: colors.expense,
    justifyContent: 'center',
    alignItems: 'center',
    width: 65,
    height: '100%',
    paddingHorizontal: 8,
  },
  swipeActionText: {
    color: colors.white,
    fontSize: 11,
    fontWeight: '600',
    marginTop: 4,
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
  header: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 8,
    flexDirection: 'column',
    gap: 12,
  },
  pageTitle: {
    fontSize: 26,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  pageSubtitle: {
    fontSize: 13,
    color: colors.textMuted,
    marginTop: 2,
  },
  headerButtonsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  monthNavigation: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: colors.surface,
    marginHorizontal: 16,
    marginBottom: 16,
    borderRadius: 12,
  },
  monthNavButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 8,
  },
  monthNavButtonDisabled: {
    opacity: 0.35,
  },
  monthNavCenter: {
    flex: 1,
    alignItems: 'center',
  },
  monthNavText: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  primaryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.primary,
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 8,
    alignSelf: 'flex-start',
  },
  primaryButtonText: {
    color: colors.white,
    fontWeight: '600',
    fontSize: 13,
  },
  secondaryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 8,
    alignSelf: 'flex-start',
  },
  secondaryButtonText: {
    color: colors.textPrimary,
    fontWeight: '600',
    fontSize: 13,
  },
  summaryCard: {
    marginHorizontal: 16,
    marginBottom: 16,
  },
  summaryTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.textPrimary,
    marginBottom: 14,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 14,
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
    fontSize: 17,
    fontWeight: '700',
    marginTop: 4,
  },
  balanceRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  balanceLabel: {
    fontSize: 13,
    color: colors.textMuted,
  },
  balanceValue: {
    fontSize: 18,
    fontWeight: '700',
  },
  filterContainer: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    marginBottom: 12,
    gap: 8,
  },
  filterButton: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: colors.surface,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.borderSubtle,
  },
  filterButtonActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  filterButtonText: {
    fontSize: 11,
    color: colors.textMuted,
    fontWeight: '500',
  },
  filterButtonTextActive: {
    color: colors.white,
    fontWeight: '600',
  },
  categoryFilterContainer: {
    marginBottom: 12,
  },
  categoryFilterToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
    gap: 8,
  },
  categoryFilterToggleText: {
    flex: 1,
    fontSize: 13,
    color: colors.textMuted,
  },
  categoryList: {
    paddingHorizontal: 16,
    marginTop: 4,
  },
  categoryManager: {
    flex: 1,
  },
  categoryManagerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  categoryManagerIcon: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  categoryManagerInfo: {
    flex: 1,
  },
  categoryManagerName: {
    color: colors.textPrimary,
    fontSize: 14,
    fontWeight: '600',
  },
  categoryManagerType: {
    color: colors.textMuted,
    fontSize: 11,
    marginTop: 2,
  },
  categoryChip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 18,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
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
    padding: 14,
  },
  transactionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  iconContainer: {
    width: 38,
    height: 38,
    borderRadius: 19,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  transactionInfo: {
    flex: 1,
  },
  transactionDescription: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.textPrimary,
    marginBottom: 3,
  },
  transactionDescriptionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  recurrenceIcon: {
    marginLeft: 4,
  },
  transactionMeta: {
    fontSize: 11,
    color: colors.textMuted,
  },
  transactionActions: {
    alignItems: 'flex-end',
    gap: 6,
  },
  transactionAmount: {
    fontSize: 15,
    fontWeight: '700',
  },
  actionButtonsRow: {
    flexDirection: 'row',
    gap: 12,
  },
  actionButton: {
    padding: 4,
  },
  emptyContainer: {
    paddingVertical: 56,
    paddingHorizontal: 24,
    alignItems: 'center',
  },
  emptyTitle: {
    marginTop: 16,
    fontSize: 17,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  emptySubtitle: {
    marginTop: 6,
    fontSize: 13,
    color: colors.textMuted,
    textAlign: 'center',
    marginBottom: 20,
  },
  datePickerButton: {
    minHeight: 46,
    backgroundColor: colors.surfaceElevated,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  datePickerButtonText: {
    color: colors.textPrimary,
    fontSize: 14,
    flex: 1,
  },
  calendarOverlay: {
    flex: 1,
    backgroundColor: colors.overlay,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  calendarModal: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: colors.surface,
    borderRadius: 18,
    padding: 18,
  },
  calendarHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  calendarMonthButton: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: colors.surfaceElevated,
    alignItems: 'center',
    justifyContent: 'center',
  },
  calendarMonthTitle: {
    color: colors.textPrimary,
    fontSize: 16,
    fontWeight: '700',
    textTransform: 'capitalize',
  },
  calendarGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  calendarWeekday: {
    width: '14.2857%',
    textAlign: 'center',
    color: colors.textMuted,
    fontSize: 11,
    fontWeight: '600',
    paddingVertical: 9,
  },
  calendarEmptyDay: {
    width: '14.2857%',
    aspectRatio: 1,
  },
  calendarDay: {
    width: '14.2857%',
    aspectRatio: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 24,
  },
  calendarDaySelected: {
    backgroundColor: colors.primary,
  },
  calendarDayText: {
    color: colors.textPrimary,
    fontSize: 13,
  },
  calendarDayTextSelected: {
    color: colors.white,
    fontWeight: '700',
  },
  calendarCancelButton: {
    alignSelf: 'flex-end',
    paddingVertical: 12,
    paddingHorizontal: 14,
    marginTop: 10,
  },
  categoryModalOverlay: {
    flex: 1,
    backgroundColor: colors.overlay,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  categoryModalContent: {
    width: '100%',
    maxWidth: 520,
    height: '82%',
    maxHeight: 720,
    backgroundColor: colors.surface,
    borderRadius: 20,
    padding: 20,
    overflow: 'hidden',
  },
  // Modals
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
    maxHeight: '90%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  modalScroll: {
    maxHeight: 520,
  },
  typeSelectorContainer: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 14,
  },
  typeButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 10,
    borderRadius: 8,
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.border,
  },
  typeButtonExpenseActive: {
    backgroundColor: colors.expense,
    borderColor: colors.expense,
  },
  typeButtonIncomeActive: {
    backgroundColor: colors.income,
    borderColor: colors.income,
  },
  typeButtonTransferActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  typeButtonText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textMuted,
  },
  typeButtonTextActive: {
    color: colors.white,
  },
  inputLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textSecondary,
    marginBottom: 6,
    marginTop: 10,
  },
  labelWithAction: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  linkText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.primary,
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
  notesInput: {
    minHeight: 60,
    textAlignVertical: 'top',
  },
  chipRow: {
    marginBottom: 10,
  },
  chipItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 16,
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.border,
    marginRight: 8,
  },
  chipItemActive: {
    backgroundColor: colors.primarySubtle,
    borderColor: colors.primary,
  },
  chipText: {
    fontSize: 12,
    color: colors.textMuted,
  },
  chipTextActive: {
    color: colors.primary,
    fontWeight: '600',
  },
  errorBanner: {
    color: colors.expense,
    fontSize: 12,
    marginTop: 10,
    marginBottom: 6,
  },
  modalButtonsRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 20,
    marginBottom: 10,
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
  iconGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 10,
  },
  iconChoice: {
    width: 40,
    height: 40,
    borderRadius: 8,
    backgroundColor: colors.surfaceElevated,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
  },
  iconChoiceActive: {
    borderColor: colors.primary,
    backgroundColor: colors.primarySubtle,
  },
  colorGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 10,
  },
  colorChoice: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  colorChoiceActive: {
    borderColor: colors.white,
    transform: [{ scale: 1.15 }],
  },
  deleteDialog: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    padding: 24,
    marginHorizontal: 20,
    alignItems: 'center',
    alignSelf: 'center',
    width: '90%',
  },
  deleteTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.textPrimary,
    marginTop: 12,
    marginBottom: 8,
  },
  deleteMessage: {
    fontSize: 13,
    color: colors.textMuted,
    textAlign: 'center',
    lineHeight: 18,
    marginBottom: 16,
  },
  deleteConfirmButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 8,
    backgroundColor: colors.expense,
    alignItems: 'center',
  },
  deleteConfirmText: {
    color: colors.white,
    fontWeight: '700',
    fontSize: 14,
  },
  deleteScopeOptions: {
    width: '100%',
    gap: 8,
  },
  deleteScopeButton: {
    paddingVertical: 13,
    paddingHorizontal: 14,
    borderRadius: 8,
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
  },
  deleteScopeButtonDanger: {
    backgroundColor: colors.expense,
    borderColor: colors.expense,
  },
  deleteScopeButtonDangerText: {
    color: colors.white,
  },
  deleteScopeButtonText: {
    color: colors.textPrimary,
    fontWeight: '600',
    fontSize: 14,
  },
  deleteScopeCancel: {
    alignSelf: 'center',
    padding: 10,
    marginTop: 2,
  },
  editScopeSubtitle: {
    fontSize: 14,
    color: colors.textSecondary,
    marginBottom: 20,
    lineHeight: 20,
  },
  editScopeOption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 16,
    paddingHorizontal: 16,
    backgroundColor: colors.surfaceElevated,
    borderRadius: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: colors.border,
  },
  editScopeOptionText: {
    flex: 1,
  },
  editScopeOptionTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.textPrimary,
    marginBottom: 2,
  },
  editScopeOptionDesc: {
    fontSize: 12,
    color: colors.textMuted,
  },
});
