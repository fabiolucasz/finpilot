import { getAuth } from '@react-native-firebase/auth';
import { getApp } from '@react-native-firebase/app';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  getFirestore,
  increment,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from '@react-native-firebase/firestore';

let _firestoreInstance: any = null;
export const getFirestoreDb = () => {
  if (!_firestoreInstance) {
    _firestoreInstance = getFirestore(getApp(), 'finpilot');
  }
  return _firestoreInstance;
};

export const firestore = new Proxy({} as any, {
  get(_target, prop) {
    return (getFirestoreDb() as any)[prop];
  },
});

const currentUserId = (): string => {
  const uid = getAuth().currentUser?.uid;
  if (!uid) throw new Error('Faça login para acessar seus dados.');
  return uid;
};

const userCollection = (name: string) => collection(firestore, 'users', currentUserId(), name);
const userDocument = (collectionName: string, id: string) =>
  doc(firestore, 'users', currentUserId(), collectionName, id);

const toDateString = (value: any): string | null => {
  if (!value) return null;
  const date = typeof value.toDate === 'function' ? value.toDate() : new Date(value);
  return date.toISOString().slice(0, 10);
};

const accountFromDoc = (snapshot: any) => {
  const data = snapshot.data();
  return {
    id: snapshot.id,
    name: data.name,
    account_type: data.accountType,
    balance_cents: data.balanceCents,
    currency: data.currency,
    color: data.color,
    is_manual: data.isManual,
    is_active: data.isActive,
    created_at: toDateString(data.createdAt) ?? new Date().toISOString(),
  };
};

const categoryFromDoc = (snapshot: any) => {
  const data = snapshot.data();
  return {
    id: snapshot.id,
    name: data.name,
    icon: data.icon,
    color: data.color,
    type: data.type,
    is_system_default: data.isSystemDefault,
    parent_id: data.parentId ?? null,
  };
};

const transactionFromDoc = (snapshot: any, accountNames: Map<string, string>, categories: Map<string, any>) => {
  const data = snapshot.data();
  const category = data.categoryId ? categories.get(data.categoryId) : undefined;
  return {
    id: snapshot.id,
    user_id: data.userId,
    account_id: data.accountId,
    destination_account_id: data.destinationAccountId ?? null,
    category_id: data.categoryId ?? null,
    category_name: category?.name ?? null,
    category_icon: category?.icon ?? null,
    category_color: category?.color ?? null,
    account_name: accountNames.get(data.accountId) ?? null,
    amount_cents: data.amountCents,
    type: data.type,
    description: data.description,
    transaction_date: toDateString(data.transactionDate) ?? '',
    settlement_date: toDateString(data.settlementDate),
    status: data.status,
    origin: data.origin,
    external_id: data.externalId ?? null,
    notes: data.notes ?? null,
    recurrence_type: data.recurrenceType ?? null,
    recurrence_interval: data.recurrenceInterval ?? null,
    recurrence_count: data.recurrenceCount ?? null,
    recurrence_end_date: toDateString(data.recurrenceEndDate),
    parent_transaction_id: data.parentTransactionId ?? null,
    installment_number: data.installmentNumber ?? null,
    total_installments: data.totalInstallments ?? null,
  };
};

const DEFAULT_CATEGORIES = [
  { id: 'default_expense_food', name: 'Alimentação', icon: 'utensils', color: '#EF4444', type: 'expense' },
  { id: 'default_expense_home', name: 'Moradia', icon: 'home', color: '#F59E0B', type: 'expense' },
  { id: 'default_expense_transport', name: 'Transporte', icon: 'car', color: '#3B82F6', type: 'expense' },
  { id: 'default_expense_health', name: 'Saúde', icon: 'heart', color: '#10B981', type: 'expense' },
  { id: 'default_expense_education', name: 'Educação', icon: 'book', color: '#8B5CF6', type: 'expense' },
  { id: 'default_expense_leisure', name: 'Lazer', icon: 'film', color: '#EC4899', type: 'expense' },
  { id: 'default_expense_subscriptions', name: 'Assinaturas', icon: 'refresh-cw', color: '#6366F1', type: 'expense' },
  { id: 'default_expense_shopping', name: 'Compras', icon: 'shopping-bag', color: '#14B8A6', type: 'expense' },
  { id: 'default_expense_taxes', name: 'Impostos', icon: 'file-text', color: '#6B7280', type: 'expense' },
  { id: 'default_expense_investments', name: 'Investimentos', icon: 'trending-up', color: '#059669', type: 'expense' },
  { id: 'default_income_salary', name: 'Salário', icon: 'briefcase', color: '#10B981', type: 'income' },
  { id: 'default_income_extra', name: 'Renda Extra', icon: 'plus-circle', color: '#34D399', type: 'income' },
  { id: 'default_income_yield', name: 'Rendimentos', icon: 'dollar-sign', color: '#059669', type: 'income' },
  { id: 'default_income_other', name: 'Outras Receitas', icon: 'arrow-down-circle', color: '#6EE7B7', type: 'income' },
  { id: 'default_transfer', name: 'Transferência', icon: 'repeat', color: '#64748B', type: 'transfer' },
];

export async function ensureFirebaseUserProfile(user: {
  uid: string;
  email: string | null;
  displayName: string | null;
  emailVerified: boolean;
}) {
  if (!user.email) throw new Error('A conta Firebase precisa ter um e-mail.');
  const profileRef = doc(firestore, 'users', user.uid);
  const profileSnapshot = await getDoc(profileRef);

  if (!profileSnapshot.exists()) {
    await setDoc(profileRef, {
      uid: user.uid,
      email: user.email.toLowerCase(),
      fullName: user.displayName || user.email,
      isActive: true,
      isVerified: user.emailVerified,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  const categoriesRef = collection(firestore, 'users', user.uid, 'categories');
  const accountsRef = collection(firestore, 'users', user.uid, 'accounts');
  const [categories, accounts] = await Promise.all([getDocs(categoriesRef), getDocs(accountsRef)]);
  const batch = writeBatch(firestore);
  let hasInitializationWrites = false;

  if (categories.empty) {
    for (const category of DEFAULT_CATEGORIES) {
      batch.set(doc(firestore, 'users', user.uid, 'categories', category.id), {
        ...category,
        userId: user.uid,
        parentId: null,
        isSystemDefault: true,
        createdAt: serverTimestamp(),
      });
      hasInitializationWrites = true;
    }
  }

  if (accounts.empty) {
    batch.set(doc(firestore, 'users', user.uid, 'accounts', 'default_wallet'), {
      id: 'default_wallet',
      userId: user.uid,
      name: 'Carteira',
      accountType: 'cash_wallet',
      balanceCents: 0,
      currency: 'BRL',
      color: '#0066FF',
      isManual: true,
      isActive: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    hasInitializationWrites = true;
  }

  if (hasInitializationWrites) await batch.commit();

  const savedProfile = (await getDoc(profileRef)).data();
  return {
    id: user.uid,
    email: savedProfile?.email ?? user.email,
    full_name: savedProfile?.fullName ?? user.displayName ?? user.email,
    is_active: savedProfile?.isActive ?? true,
    is_verified: savedProfile?.isVerified ?? user.emailVerified,
  };
}

export async function listAccounts(year?: number, month?: number) {
  const [accountSnapshot, transactionSnapshot, categoryDocs] = await Promise.all([
    getDocs(userCollection('accounts')),
    getDocs(userCollection('transactions')),
    getDocs(userCollection('categories')),
  ]);

  const now = new Date();
  const selectedYear = year ?? now.getFullYear();
  const selectedMonth = month ?? now.getMonth() + 1;
  const lastDayOfMonth = new Date(selectedYear, selectedMonth, 0).getDate();
  const monthEndStr = `${selectedYear}-${String(selectedMonth).padStart(2, '0')}-${String(lastDayOfMonth).padStart(2, '0')}`;

  const accountNames = new Map<string, string>(
    accountSnapshot.docs.map((item: any) => [item.id, item.data().name] as [string, string]),
  );
  const categories = new Map<string, any>(
    categoryDocs.docs.map((item: any) => [item.id, categoryFromDoc(item)] as [string, any]),
  );

  const allTransactions = transactionSnapshot.docs.map((item: any) =>
    transactionFromDoc(item, accountNames, categories),
  );

  const rawAccounts = accountSnapshot.docs
    .map(accountFromDoc)
    .filter((account: any) => account.is_active)
    .sort((a: any, b: any) => a.created_at.localeCompare(b.created_at));

  return rawAccounts.map((account: any) => {
    let effectiveBalance = account.balance_cents;

    for (const tx of allTransactions) {
      let delta = 0;
      if (tx.type === 'income' && tx.account_id === account.id) {
        delta = tx.amount_cents;
      } else if (tx.type === 'expense' && tx.account_id === account.id) {
        delta = -tx.amount_cents;
      } else if (tx.type === 'transfer') {
        if (tx.account_id === account.id) delta = -tx.amount_cents;
        if (tx.destination_account_id === account.id) delta = tx.amount_cents;
      }

      if (delta === 0) continue;

      if (tx.transaction_date > monthEndStr) {
        if (tx.status === 'confirmed') {
          effectiveBalance -= delta;
        }
      } else {
        if (tx.status === 'pending') {
          effectiveBalance += delta;
        }
      }
    }

    return {
      ...account,
      balance_cents: effectiveBalance,
    };
  });
}

export async function createAccount(input: {
  name: string;
  account_type: string;
  initial_balance_cents: number;
  currency?: string;
  color?: string;
}) {
  const id = doc(userCollection('accounts')).id;
  const uid = currentUserId();
  await setDoc(userDocument('accounts', id), {
    id,
    userId: uid,
    name: input.name.trim(),
    accountType: input.account_type,
    balanceCents: input.initial_balance_cents,
    currency: input.currency ?? 'BRL',
    color: input.color ?? '#0066FF',
    isManual: true,
    isActive: true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return { id, ...input, balance_cents: input.initial_balance_cents, is_active: true };
}

export async function updateAccount(id: string, input: {
  name?: string;
  account_type?: string;
  color?: string;
  balance_cents?: number;
}) {
  const patch: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (typeof input.name === 'string') patch.name = input.name.trim();
  if (typeof input.account_type === 'string') patch.accountType = input.account_type;
  if (typeof input.color === 'string') patch.color = input.color;
  if (typeof input.balance_cents === 'number') patch.balanceCents = input.balance_cents;
  await updateDoc(userDocument('accounts', id), patch);
}

export async function deactivateAccount(id: string) {
  await updateDoc(userDocument('accounts', id), {
    isActive: false,
    updatedAt: serverTimestamp(),
  });
}

export async function listCategories(type?: string) {
  const snapshot = await getDocs(userCollection('categories'));
  return snapshot.docs
    .map(categoryFromDoc)
    .filter((category) => !type || category.type === type)
    .sort((a, b) => Number(b.is_system_default) - Number(a.is_system_default) || a.name.localeCompare(b.name));
}

export async function createCategory(input: {
  name: string;
  icon?: string;
  color?: string;
  type: string;
  parent_id?: string;
}) {
  const id = doc(userCollection('categories')).id;
  await setDoc(userDocument('categories', id), {
    id,
    userId: currentUserId(),
    parentId: input.parent_id ?? null,
    name: input.name.trim(),
    icon: input.icon ?? 'tag',
    color: input.color ?? '#6B7280',
    type: input.type,
    isSystemDefault: false,
    createdAt: serverTimestamp(),
  });
  return { id, ...input, icon: input.icon ?? 'tag', color: input.color ?? '#6B7280', is_system_default: false };
}

export async function updateCategory(id: string, input: {
  name?: string;
  icon?: string;
  color?: string;
  type?: string;
}) {
  const patch: Record<string, unknown> = {};
  if (typeof input.name === 'string') patch.name = input.name.trim();
  if (typeof input.icon === 'string') patch.icon = input.icon;
  if (typeof input.color === 'string') patch.color = input.color;
  if (typeof input.type === 'string') patch.type = input.type;
  await updateDoc(userDocument('categories', id), patch);
}

export async function deleteCategory(id: string) {
  await deleteDoc(userDocument('categories', id));
}

export async function listTransactions(filters?: {
  startDate?: string;
  endDate?: string;
  categoryId?: string;
  type?: string;
}) {
  const [transactionSnapshot, accountSnapshot, categorySnapshot] = await Promise.all([
    getDocs(userCollection('transactions')),
    getDocs(userCollection('accounts')),
    getDocs(userCollection('categories')),
  ]);
  const accountNames = new Map(accountSnapshot.docs.map((item) => [item.id, item.data().name]));
  const categories = new Map(categorySnapshot.docs.map((item) => [item.id, categoryFromDoc(item)]));
  return transactionSnapshot.docs
    .map((item) => transactionFromDoc(item, accountNames, categories))
    .filter((item) => !filters?.startDate || item.transaction_date >= filters.startDate)
    .filter((item) => !filters?.endDate || item.transaction_date <= filters.endDate)
    .filter((item) => !filters?.categoryId || item.category_id === filters.categoryId)
    .filter((item) => !filters?.type || item.type === filters.type)
    .sort((a, b) => b.transaction_date.localeCompare(a.transaction_date));
}

function balanceDelta(transaction: Record<string, any>) {
  const deltas = new Map<string, number>();
  if (transaction.status !== 'confirmed') return deltas;
  const amount = transaction.amount_cents as number;
  const accountId = transaction.account_id as string;
  const destinationId = transaction.destination_account_id as string | null | undefined;
  if (transaction.type === 'income') deltas.set(accountId, amount);
  if (transaction.type === 'expense') deltas.set(accountId, -amount);
  if (transaction.type === 'transfer') {
    deltas.set(accountId, -amount);
    if (destinationId) deltas.set(destinationId, amount);
  }
  return deltas;
}

function transactionPayload(id: string, input: Record<string, any>, uid: string, createdAt: unknown) {
  const asTimestamp = (value?: string | null) => value ? new Date(value.length === 10 ? `${value}T00:00:00.000Z` : value) : null;
  return {
    id,
    userId: uid,
    accountId: input.account_id,
    destinationAccountId: input.destination_account_id ?? null,
    categoryId: input.category_id ?? null,
    amountCents: input.amount_cents,
    type: input.type,
    description: String(input.description).trim(),
    transactionDate: asTimestamp(input.transaction_date ?? new Date().toISOString()),
    settlementDate: asTimestamp(input.settlement_date),
    status: input.status ?? 'confirmed',
    origin: input.origin ?? 'manual',
    externalId: input.external_id ?? null,
    notes: input.notes ?? null,
    recurrenceType: input.recurrence_type ?? null,
    recurrenceInterval: input.recurrence_interval ?? null,
    recurrenceCount: input.recurrence_count ?? null,
    recurrenceEndDate: asTimestamp(input.recurrence_end_date),
    parentTransactionId: input.parent_transaction_id ?? null,
    installmentNumber: input.installment_number ?? null,
    totalInstallments: input.total_installments ?? null,
    createdAt,
    updatedAt: serverTimestamp(),
  };
}

async function ensureDefaultAccount(): Promise<string> {
  const accounts = await listAccounts();
  if (accounts.length > 0) return accounts[0].id;
  const account = await createAccount({
    name: 'Carteira',
    account_type: 'cash_wallet',
    initial_balance_cents: 0,
  });
  return account.id;
}

const MAX_RECURRING_OCCURRENCES = 498;

function dateString(date: Date) {
  return date.getUTCFullYear() + '-' + String(date.getUTCMonth() + 1).padStart(2, '0') + '-' + String(date.getUTCDate()).padStart(2, '0');
}

function recurringDate(baseDate: Date, type: string, interval: number, index: number) {
  const date = new Date(baseDate);
  const step = interval * index;
  if (type === 'daily') {
    date.setUTCDate(date.getUTCDate() + step);
  } else if (type === 'weekly') {
    date.setUTCDate(date.getUTCDate() + step * 7);
  } else if (type === 'yearly') {
    const targetYear = date.getUTCFullYear() + step;
    const month = date.getUTCMonth();
    const day = date.getUTCDate();
    const lastDay = new Date(Date.UTC(targetYear, month + 1, 0)).getUTCDate();
    date.setUTCFullYear(targetYear, month, Math.min(day, lastDay));
  } else {
    const targetMonthIndex = date.getUTCMonth() + step;
    const targetYear = date.getUTCFullYear() + Math.floor(targetMonthIndex / 12);
    const targetMonth = targetMonthIndex % 12;
    const day = date.getUTCDate();
    const lastDay = new Date(Date.UTC(targetYear, targetMonth + 1, 0)).getUTCDate();
    date.setUTCFullYear(targetYear, targetMonth, Math.min(day, lastDay));
  }
  return dateString(date);
}

function recurrenceDates(input: Record<string, any>, baseDateString: string) {
  const type = input.recurrence_type as string | undefined;
  if (!type) return [baseDateString];

  const count = Number(type === 'installments' ? input.total_installments : input.recurrence_count);
  if (!Number.isInteger(count) || count < 2) {
    throw new Error('Informe pelo menos duas ocorrências para a repetição.');
  }
  if (count > MAX_RECURRING_OCCURRENCES) {
    throw new Error('A repetição pode ter no máximo ' + MAX_RECURRING_OCCURRENCES + ' ocorrências por vez.');
  }

  const interval = Math.max(1, Number(input.recurrence_interval) || 1);
  const baseDate = new Date(baseDateString + 'T12:00:00.000Z');
  const endDate = input.recurrence_end_date ? String(input.recurrence_end_date).slice(0, 10) : null;
  const dates: string[] = [];
  for (let index = 0; index < count; index += 1) {
    const occurrenceDate = index === 0 ? baseDateString : recurringDate(baseDate, type, interval, index);
    if (endDate && occurrenceDate > endDate) break;
    dates.push(occurrenceDate);
  }
  if (dates.length < 2) throw new Error('A data final precisa permitir pelo menos duas ocorrências.');
  return dates;
}

export async function createTransaction(input: Record<string, any>) {
  const uid = currentUserId();
  const accountId = input.account_id ?? await ensureDefaultAccount();
  const id = doc(userCollection('transactions')).id;
  const baseDateString = String(input.transaction_date ?? new Date().toISOString()).slice(0, 10);
  const dates = recurrenceDates(input, baseDateString);
  const isRecurring = Boolean(input.recurrence_type);
  const today = new Date().toISOString().slice(0, 10);
  const batch = writeBatch(firestore);
  const balanceChanges = new Map<string, number>();
  const rootStatus = input.status ?? (baseDateString > today ? 'pending' : 'confirmed');

  dates.forEach((occurrenceDate, index) => {
    const occurrenceId = index === 0 ? id : doc(userCollection('transactions')).id;
    const status = index === 0
      ? rootStatus
      : (occurrenceDate <= today ? (input.status ?? 'confirmed') : 'pending');
    const occurrenceInput = {
      ...input,
      account_id: accountId,
      transaction_date: occurrenceDate,
      status,
      parent_transaction_id: index === 0 ? (input.parent_transaction_id ?? null) : id,
      installment_number: input.recurrence_type === 'installments' ? index + 1 : input.installment_number,
      total_installments: input.recurrence_type === 'installments' ? dates.length : input.total_installments,
    };
    const payload = transactionPayload(occurrenceId, occurrenceInput, uid, serverTimestamp());
    batch.set(userDocument('transactions', occurrenceId), payload);

    for (const [account, delta] of balanceDelta(occurrenceInput)) {
      balanceChanges.set(account, (balanceChanges.get(account) ?? 0) + delta);
    }
  });

  for (const [account, delta] of balanceChanges) {
    if (delta !== 0) {
      batch.update(userDocument('accounts', account), {
        balanceCents: increment(delta),
        updatedAt: serverTimestamp(),
      });
    }
  }
  await batch.commit();
  return { id, ...input, account_id: accountId, status: rootStatus };
}

export async function updateTransaction(id: string, input: Record<string, any>) {
  const transactionRef = userDocument('transactions', id);
  const existingSnapshot = await getDoc(transactionRef);
  if (!existingSnapshot.exists()) throw new Error('Transação não encontrada.');
  const existingData = existingSnapshot.data();
  const oldTransaction = {
    account_id: existingData.accountId,
    destination_account_id: existingData.destinationAccountId,
    amount_cents: existingData.amountCents,
    type: existingData.type,
    status: existingData.status,
  };
  const merged = { ...oldTransaction, ...input };
  const updatedData = transactionPayload(id, {
    ...existingData,
    ...input,
    account_id: merged.account_id,
    destination_account_id: merged.destination_account_id,
    amount_cents: merged.amount_cents,
    type: merged.type,
    status: merged.status,
    category_id: input.category_id ?? existingData.categoryId,
    transaction_date: input.transaction_date ?? toDateString(existingData.transactionDate),
    description: input.description ?? existingData.description,
    notes: input.notes ?? existingData.notes,
    recurrence_type: input.recurrence_type ?? existingData.recurrenceType,
    recurrence_interval: input.recurrence_interval ?? existingData.recurrenceInterval,
    recurrence_count: input.recurrence_count ?? existingData.recurrenceCount,
    recurrence_end_date: input.recurrence_end_date ?? toDateString(existingData.recurrenceEndDate),
    installment_number: input.installment_number ?? existingData.installmentNumber,
    total_installments: input.total_installments ?? existingData.totalInstallments,
    settlement_date: toDateString(existingData.settlementDate),
    origin: existingData.origin,
    external_id: existingData.externalId,
    parent_transaction_id: existingData.parentTransactionId,
  }, currentUserId(), existingData.createdAt);

  const oldDeltas = balanceDelta(oldTransaction);
  const newDeltas = balanceDelta(merged);
  const changes = new Map<string, number>();
  for (const [account, delta] of oldDeltas) changes.set(account, (changes.get(account) ?? 0) - delta);
  for (const [account, delta] of newDeltas) changes.set(account, (changes.get(account) ?? 0) + delta);

  const batch = writeBatch(firestore);
  batch.update(transactionRef, updatedData);
  for (const [account, delta] of changes) {
    if (delta !== 0) {
      batch.update(userDocument('accounts', account), {
        balanceCents: increment(delta),
        updatedAt: serverTimestamp(),
      });
    }
  }
  await batch.commit();
}

export async function deleteTransaction(id: string, scope: 'single' | 'future' | 'all' = 'single') {
  const transactionSnapshot = await getDocs(userCollection('transactions'));
  const targetSnapshot = transactionSnapshot.docs.find((item) => item.id === id);
  if (!targetSnapshot) return;

  const targetData = targetSnapshot.data();
  const isRecurring = Boolean(targetData.recurrenceType || targetData.parentTransactionId);
  const rootId = targetData.parentTransactionId || targetSnapshot.id;
  const series = isRecurring
    ? transactionSnapshot.docs.filter((item) => {
        const itemData = item.data();
        return item.id === rootId || itemData.parentTransactionId === rootId;
      })
    : [targetSnapshot];

  const targetDate = toDateString(targetData.transactionDate) ?? '';
  const toDelete = scope === 'all'
    ? series
    : scope === 'future' && isRecurring
      ? series.filter((item) => (toDateString(item.data().transactionDate) ?? '') >= targetDate)
      : [targetSnapshot];
  const deletedIds = new Set(toDelete.map((item) => item.id));
  const remaining = series
    .filter((item) => !deletedIds.has(item.id))
    .sort((a, b) =>
      (toDateString(a.data().transactionDate) ?? '').localeCompare(toDateString(b.data().transactionDate) ?? ''),
    );

  const batch = writeBatch(firestore);
  const balanceChanges = new Map<string, number>();

  for (const item of toDelete) {
    const itemData = item.data();
    for (const [accountId, delta] of balanceDelta({
      account_id: itemData.accountId,
      destination_account_id: itemData.destinationAccountId,
      amount_cents: itemData.amountCents,
      type: itemData.type,
      status: itemData.status,
    })) {
      balanceChanges.set(accountId, (balanceChanges.get(accountId) ?? 0) - delta);
    }
    batch.delete(userDocument('transactions', item.id));
  }

  if (isRecurring && remaining.length > 0) {
    const newRootId = remaining[0].id;
    const occurrenceCount = remaining.length;
    remaining.forEach((item, index) => {
      const itemData = item.data();
      const updates: Record<string, unknown> = {
        parentTransactionId: index === 0 ? null : newRootId,
        updatedAt: serverTimestamp(),
      };
      if (itemData.recurrenceType === 'installments') {
        updates.installmentNumber = index + 1;
        updates.totalInstallments = occurrenceCount;
      } else if (itemData.recurrenceType) {
        updates.recurrenceCount = occurrenceCount;
      }
      batch.update(userDocument('transactions', item.id), updates);
    });
  }

  for (const [accountId, delta] of balanceChanges) {
    if (delta !== 0) {
      batch.update(userDocument('accounts', accountId), {
        balanceCents: increment(delta),
        updatedAt: serverTimestamp(),
      });
    }
  }
  await batch.commit();
}

export async function getDashboard(year?: number, month?: number) {
  const now = new Date();
  const selectedYear = year ?? now.getFullYear();
  const selectedMonth = month ?? now.getMonth() + 1;
  const monthKey = `${selectedYear}-${String(selectedMonth).padStart(2, '0')}`;
  const previousDate = new Date(selectedYear, selectedMonth - 2, 1);
  const previousMonthKey = `${previousDate.getFullYear()}-${String(previousDate.getMonth() + 1).padStart(2, '0')}`;

  const [accounts, transactions] = await Promise.all([
    listAccounts(selectedYear, selectedMonth),
    listTransactions(),
  ]);

  const current = transactions.filter((transaction: any) => transaction.transaction_date.startsWith(monthKey));
  const previous = transactions.filter((transaction: any) => transaction.transaction_date.startsWith(previousMonthKey));

  const sumType = (items: typeof transactions, type: string) =>
    items.filter((transaction: any) => transaction.type === type)
      .reduce((sum: number, transaction: any) => sum + transaction.amount_cents, 0);
  const income = sumType(current, 'income');
  const expense = sumType(current, 'expense');
  const previousIncome = sumType(previous, 'income');
  const previousExpense = sumType(previous, 'expense');
  const percentChange = (value: number, previousValue: number) =>
    previousValue === 0 ? null : ((value - previousValue) / previousValue) * 100;

  const expensesByCategory = new Map<string, { name: string; icon: string; color: string; amount: number }>();
  for (const transaction of current) {
    if (transaction.type !== 'expense') continue;
    const key = transaction.category_id ?? transaction.category_name ?? 'uncategorized';
    const entry = expensesByCategory.get(key) ?? {
      name: transaction.category_name ?? 'Sem categoria',
      icon: transaction.category_icon ?? 'tag',
      color: transaction.category_color ?? '#6B7280',
      amount: 0,
    };
    entry.amount += transaction.amount_cents;
    expensesByCategory.set(key, entry);
  }
  const spendingByCategory = [...expensesByCategory.entries()]
    .map(([categoryId, value]) => ({
      category_id: categoryId === 'uncategorized' ? null : categoryId,
      category_name: value.name,
      icon: value.icon,
      color: value.color,
      amount_cents: value.amount,
      percentage: expense === 0 ? 0 : (value.amount / expense) * 100,
    }))
    .sort((a, b) => b.amount_cents - a.amount_cents);

  const totalBalanceCents = accounts.reduce((sum: number, account: any) => sum + account.balance_cents, 0);

  return {
    total_balance_cents: totalBalanceCents,
    month_income_cents: income,
    month_expense_cents: expense,
    month_net_cents: income - expense,
    year: selectedYear,
    month: selectedMonth,
    comparison_previous_month: {
      previous_income_cents: previousIncome,
      previous_expense_cents: previousExpense,
      income_growth_pct: percentChange(income, previousIncome),
      expense_growth_pct: percentChange(expense, previousExpense),
    },
    spending_by_category: spendingByCategory,
    recent_transactions: [...current]
      .sort((a: any, b: any) => b.transaction_date.localeCompare(a.transaction_date))
      .slice(0, 10)
      .map((transaction: any) => ({
        id: transaction.id,
        description: transaction.description,
        amount_cents: transaction.amount_cents,
        type: transaction.type,
        category_name: transaction.category_name,
        category_icon: transaction.category_icon,
        category_color: transaction.category_color,
        account_name: transaction.account_name ?? 'Conta',
        transaction_date: transaction.transaction_date,
      })),
  };
}
