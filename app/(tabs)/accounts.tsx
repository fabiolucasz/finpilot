// app/(tabs)/accounts.tsx
import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Modal,
  TextInput,
  ActivityIndicator,
  Alert,
  Platform,
  KeyboardAvoidingView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { FontAwesome } from '@expo/vector-icons';
import { colors } from '../../src/constants/theme';
import { Card } from '../../src/components/ui/Card';
import {
  useAccounts,
  useCreateAccount,
  useUpdateAccount,
  useDeleteAccount,
  type FinancialAccount,
} from '../../src/hooks/useAccounts';
import { useTransactions, type Transaction } from '../../src/hooks/useTransactions';
import { centsToMoneyInput, moneyInputToCents, formatMoneyInput } from '../../src/utils/money';

export default function AccountsScreen() {
  const { data: accounts, isLoading, isError, refetch } = useAccounts();
  const { data: allTransactions } = useTransactions();
  const createAccountMutation = useCreateAccount();
  const updateAccountMutation = useUpdateAccount();
  const deleteAccountMutation = useDeleteAccount();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingAccount, setEditingAccount] = useState<FinancialAccount | null>(null);
  const [accountName, setAccountName] = useState('');
  const [accountType, setAccountType] = useState<
    'checking' | 'savings' | 'cash_wallet' | 'credit_card' | 'investment'
  >('cash_wallet');
  const [initialBalance, setInitialBalance] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Selected account for transaction drill-down modal
  const [selectedAccountForTx, setSelectedAccountForTx] = useState<FinancialAccount | null>(null);
  const now = new Date();
  const [txModalYear, setTxModalYear] = useState(now.getFullYear());
  const [txModalMonth, setTxModalMonth] = useState(now.getMonth());

  const formatBRL = (cents: number) => {
    return (cents / 100).toLocaleString('pt-BR', {
      style: 'currency',
      currency: 'BRL',
    });
  };

  const getAccountTypeLabel = (type: string) => {
    switch (type) {
      case 'checking':
        return 'Conta Corrente';
      case 'savings':
        return 'Poupança';
      case 'cash_wallet':
        return 'Carteira Física';
      case 'credit_card':
        return 'Cartão de Crédito';
      case 'investment':
        return 'Investimentos';
      default:
        return 'Conta';
    }
  };

  const getAccountIcon = (type: string) => {
    switch (type) {
      case 'checking':
        return 'university';
      case 'savings':
        return 'piggy-bank' as any;
      case 'cash_wallet':
        return 'money';
      case 'credit_card':
        return 'credit-card';
      case 'investment':
        return 'line-chart';
      default:
        return 'bank';
    }
  };

  const openCreateAccount = () => {
    setEditingAccount(null);
    setAccountName('');
    setAccountType('cash_wallet');
    setInitialBalance('');
    setErrorMsg(null);
    setIsModalOpen(true);
  };

  const openEditAccount = (account: FinancialAccount) => {
    setEditingAccount(account);
    setAccountName(account.name);
    setAccountType(account.account_type);
    setInitialBalance(centsToMoneyInput(account.balance_cents));
    setErrorMsg(null);
    setIsModalOpen(true);
  };

  const handleDeleteAccount = (account: FinancialAccount) => {
    const remove = async () => {
      try {
        await deleteAccountMutation.mutateAsync(account.id);
      } catch {
        Alert.alert('Erro', 'Não foi possível excluir a carteira.');
      }
    };
    if (typeof globalThis.confirm === 'function') {
      if (globalThis.confirm('Excluir ' + account.name + '?')) void remove();
    } else {
      Alert.alert('Excluir carteira?', 'Deseja excluir ' + account.name + '?', [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Excluir', style: 'destructive', onPress: () => void remove() },
      ]);
    }
  };

  const handleSaveAccount = async () => {
    if (!accountName.trim()) {
      setErrorMsg('Informe o nome da conta ou carteira.');
      return;
    }

    let balanceCents: number;
    try {
      balanceCents = moneyInputToCents(initialBalance);
    } catch {
      setErrorMsg('Informe um valor de saldo válido.');
      return;
    }

    try {
      if (editingAccount) {
        await updateAccountMutation.mutateAsync({
          id: editingAccount.id,
          data: { name: accountName.trim(), account_type: accountType, balance_cents: balanceCents },
        });
      } else {
        await createAccountMutation.mutateAsync({
          name: accountName.trim(),
          account_type: accountType,
          initial_balance_cents: balanceCents,
        });
      }
      setIsModalOpen(false);
      setEditingAccount(null);
      setAccountName('');
      setInitialBalance('');
      setErrorMsg(null);
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || 'Erro ao salvar conta.');
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView style={styles.scrollView} showsVerticalScrollIndicator={false}>
        {/* Header */}
        <View style={styles.header}>
          <View>
            <Text style={styles.title}>Contas e Carteiras</Text>
            <Text style={styles.subtitle}>Gerencie suas contas manuais e carteiras de dinheiro</Text>
          </View>
          <TouchableOpacity style={styles.primaryButton} onPress={openCreateAccount}>
            <FontAwesome name="plus" size={14} color={colors.white} />
            <Text style={styles.primaryButtonText}>Nova Conta</Text>
          </TouchableOpacity>
        </View>

        {/* Accounts List */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Suas Contas e Carteiras (Toque para ver transações)</Text>

          {isLoading ? (
            <ActivityIndicator size="small" color={colors.primary} style={styles.loader} />
          ) : isError ? (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>Erro ao carregar contas.</Text>
              <TouchableOpacity onPress={() => refetch()}>
                <Text style={styles.retryLink}>Tentar novamente</Text>
              </TouchableOpacity>
            </View>
          ) : accounts && accounts.length > 0 ? (
            accounts.map((acc: FinancialAccount) => (
              <TouchableOpacity key={acc.id} activeOpacity={0.8} onPress={() => setSelectedAccountForTx(acc)}>
                <Card style={styles.accountCard}>
                  <View style={styles.accountCardHeader}>
                    <View style={styles.accountIconBox}>
                      <FontAwesome name={getAccountIcon(acc.account_type)} size={18} color={colors.primary} />
                    </View>
                    <View style={styles.accountDetails}>
                      <Text style={styles.accountName}>{acc.name}</Text>
                      <Text style={styles.accountType}>{getAccountTypeLabel(acc.account_type)}</Text>
                    </View>
                    <View style={styles.balanceContainer}>
                      <Text
                        style={[
                          styles.accountBalance,
                          { color: acc.balance_cents >= 0 ? colors.income : colors.expense },
                        ]}
                      >
                        {formatBRL(acc.balance_cents)}
                      </Text>
                      <View style={styles.accountActions}>
                        <TouchableOpacity onPress={(e) => { e.stopPropagation(); openEditAccount(acc); }} accessibilityLabel="Editar carteira">
                          <FontAwesome name="pencil" size={15} color={colors.primary} />
                        </TouchableOpacity>
                        <TouchableOpacity onPress={(e) => { e.stopPropagation(); handleDeleteAccount(acc); }} accessibilityLabel="Excluir carteira">
                          <FontAwesome name="trash" size={15} color={colors.expense} />
                        </TouchableOpacity>
                      </View>
                    </View>
                  </View>
                </Card>
              </TouchableOpacity>
            ))
          ) : (
            <Card style={styles.emptyCard}>
              <Text style={styles.emptyText}>Nenhuma conta cadastrada ainda.</Text>
            </Card>
          )}
        </View>

        {/* Open Finance Card (Future Availability) */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Open Finance</Text>
          <Card style={styles.openFinanceCard}>
            <View style={styles.ofIconBox}>
              <FontAwesome name="bank" size={28} color={colors.primary} />
            </View>
            <View style={styles.ofContent}>
              <Text style={styles.ofTitle}>Conexão Automática de Bancos</Text>
              <Text style={styles.ofDescription}>
                A sincronização automática de contas via Open Finance (Pluggy) estará disponível
                futuramente. No momento, você pode utilizar suas contas e carteiras manuais com total
                controle de receitas e despesas.
              </Text>
              <View style={styles.ofBadge}>
                <FontAwesome name="clock-o" size={12} color={colors.info} />
                <Text style={styles.ofBadgeText}>Em breve</Text>
              </View>
            </View>
          </Card>
        </View>
      </ScrollView>

      {/* Modal: Transações da Conta */}
      <Modal visible={Boolean(selectedAccountForTx)} transparent animationType="slide">
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.modalOverlay}>
          <View style={[styles.modalContent, { maxHeight: '90%' }]}>
            <View style={styles.modalHeader}>
              <View>
                <Text style={styles.modalTitle}>{selectedAccountForTx?.name}</Text>
                <Text style={styles.accountType}>{selectedAccountForTx ? getAccountTypeLabel(selectedAccountForTx.account_type) : ''}</Text>
              </View>
              <TouchableOpacity onPress={() => setSelectedAccountForTx(null)}>
                <FontAwesome name="times" size={20} color={colors.textMuted} />
              </TouchableOpacity>
            </View>

            {/* Month Navigation */}
            <View style={styles.modalMonthNav}>
              <TouchableOpacity
                onPress={() => {
                  if (txModalMonth === 0) {
                    setTxModalMonth(11);
                    setTxModalYear((prev) => prev - 1);
                  } else {
                    setTxModalMonth((prev) => prev - 1);
                  }
                }}
              >
                <FontAwesome name="chevron-left" size={14} color={colors.textPrimary} />
              </TouchableOpacity>
              <Text style={styles.modalMonthText}>
                {['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'][txModalMonth]} {txModalYear}
              </Text>
              <TouchableOpacity
                onPress={() => {
                  if (txModalMonth === 11) {
                    setTxModalMonth(0);
                    setTxModalYear((prev) => prev + 1);
                  } else {
                    setTxModalMonth((prev) => prev + 1);
                  }
                }}
              >
                <FontAwesome name="chevron-right" size={14} color={colors.textPrimary} />
              </TouchableOpacity>
            </View>

            {/* Transactions List */}
            <ScrollView showsVerticalScrollIndicator={false} style={{ marginTop: 6 }}>
              {(() => {
                const startDate = new Date(txModalYear, txModalMonth, 1).toISOString().split('T')[0];
                const endDate = new Date(txModalYear, txModalMonth + 1, 0).toISOString().split('T')[0];
                const txs = (allTransactions ?? []).filter((tx: Transaction) => {
                  if (!selectedAccountForTx) return false;
                  const matches = tx.account_id === selectedAccountForTx.id || tx.destination_account_id === selectedAccountForTx.id;
                  const inDate = tx.transaction_date >= startDate && tx.transaction_date <= endDate;
                  return matches && inDate;
                });

                if (txs.length === 0) {
                  return <Text style={styles.emptyTextModal}>Nenhum lançamento nesta conta para este mês.</Text>;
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
        </KeyboardAvoidingView>
      </Modal>

      {/* Modal: Nova Conta */}
      <Modal visible={isModalOpen} transparent animationType="slide">
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>{editingAccount ? 'Editar Conta ou Carteira' : 'Nova Conta ou Carteira'}</Text>
              <TouchableOpacity onPress={() => setIsModalOpen(false)}>
                <FontAwesome name="times" size={20} color={colors.textMuted} />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              <Text style={styles.inputLabel}>Nome da Conta / Carteira *</Text>
              <TextInput
                style={styles.modalInput}
                placeholder="Ex: Carteira Dinheiro, Nubank, Banco do Brasil..."
                placeholderTextColor={colors.textMuted}
                value={accountName}
                onChangeText={setAccountName}
              />

              <Text style={styles.inputLabel}>Tipo de Conta</Text>
              <View style={styles.typeGrid}>
                {[
                  { key: 'cash_wallet', label: 'Carteira Física', icon: 'money' },
                  { key: 'checking', label: 'Conta Corrente', icon: 'university' },
                  { key: 'savings', label: 'Poupança', icon: 'star' },
                  { key: 'investment', label: 'Investimento', icon: 'line-chart' },
                ].map((item) => (
                  <TouchableOpacity
                    key={item.key}
                    style={[
                      styles.typeOption,
                      accountType === item.key && styles.typeOptionActive,
                    ]}
                    onPress={() => setAccountType(item.key as any)}
                  >
                    <FontAwesome
                      name={item.icon as any}
                      size={14}
                      color={accountType === item.key ? colors.primary : colors.textMuted}
                    />
                    <Text
                      style={[
                        styles.typeOptionText,
                        accountType === item.key && styles.typeOptionTextActive,
                      ]}
                    >
                      {item.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={styles.inputLabel}>{editingAccount ? 'Saldo atual (R$)' : 'Saldo inicial (R$)'}</Text>
              <TextInput
                style={styles.modalInput}
                placeholder="0,00"
                placeholderTextColor={colors.textMuted}
                keyboardType="numeric"
                value={initialBalance}
                onChangeText={(value) => setInitialBalance(formatMoneyInput(value))}
              />

              {errorMsg ? <Text style={styles.errorBanner}>{errorMsg}</Text> : null}

              <View style={styles.modalButtonsRow}>
                <TouchableOpacity
                  style={styles.cancelButton}
                  onPress={() => setIsModalOpen(false)}
                >
                  <Text style={styles.cancelButtonText}>Cancelar</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.saveButton}
                  onPress={handleSaveAccount}
                  disabled={createAccountMutation.isPending || updateAccountMutation.isPending}
                >
                  {createAccountMutation.isPending || updateAccountMutation.isPending ? (
                    <ActivityIndicator size="small" color={colors.white} />
                  ) : (
                    <Text style={styles.saveButtonText}>{editingAccount ? 'Salvar Alterações' : 'Criar Conta'}</Text>
                  )}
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
  scrollView: {
    flex: 1,
  },
  header: {
    padding: 16,
    flexDirection: 'column',
    gap: 12,
  },
  title: {
    fontSize: 26,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  subtitle: {
    fontSize: 13,
    color: colors.textMuted,
    marginTop: 2,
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
  section: {
    paddingHorizontal: 16,
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.textSecondary,
    marginBottom: 10,
  },
  loader: {
    marginVertical: 16,
  },
  errorBox: {
    padding: 16,
    alignItems: 'center',
  },
  errorText: {
    color: colors.expense,
    fontSize: 14,
    marginBottom: 6,
  },
  retryLink: {
    color: colors.primary,
    fontSize: 13,
    fontWeight: '600',
  },
  accountCard: {
    marginBottom: 10,
    padding: 16,
  },
  accountCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  accountIconBox: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.primarySubtle,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  accountDetails: {
    flex: 1,
  },
  accountName: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  accountType: {
    fontSize: 12,
    color: colors.textMuted,
    marginTop: 2,
  },
  balanceContainer: {
    alignItems: 'flex-end',
    gap: 8,
  },
  accountActions: {
    flexDirection: 'row',
    gap: 16,
    paddingRight: 3,
  },
  accountBalance: {
    fontSize: 15,
    fontWeight: '700',
  },
  emptyCard: {
    padding: 20,
    alignItems: 'center',
  },
  emptyText: {
    color: colors.textMuted,
    fontSize: 14,
  },
  openFinanceCard: {
    padding: 18,
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.border,
  },
  ofIconBox: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.primarySubtle,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  ofContent: {
    gap: 6,
  },
  ofTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  ofDescription: {
    fontSize: 13,
    color: colors.textMuted,
    lineHeight: 19,
  },
  ofBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(6, 182, 212, 0.15)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    marginTop: 8,
  },
  ofBadgeText: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.info,
  },
  // Modal Month Nav for Account Txs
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
    maxHeight: '85%',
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
  typeGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 10,
  },
  typeOption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.border,
  },
  typeOptionActive: {
    backgroundColor: colors.primarySubtle,
    borderColor: colors.primary,
  },
  typeOptionText: {
    fontSize: 12,
    color: colors.textMuted,
  },
  typeOptionTextActive: {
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
});
