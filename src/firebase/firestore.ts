// src/firebase/firestore.ts
/* eslint-disable @typescript-eslint/no-var-requires */

const getAuth = () => {
  try {
    const authModule = require('@react-native-firebase/auth');
    const fn = typeof authModule === 'function' ? authModule : (authModule.default || authModule.auth);
    if (typeof fn === 'function') {
      return fn();
    }
    return authModule;
  } catch (e) {
    console.error('Failed to load @react-native-firebase/auth:', e);
    throw e;
  }
};

const getDb = () => {
  try {
    const firestoreModule = require('@react-native-firebase/firestore');
    if (typeof firestoreModule === 'function') return firestoreModule();
    if (firestoreModule.default && typeof firestoreModule.default === 'function') return firestoreModule.default();
    if (firestoreModule.firestore && typeof firestoreModule.firestore === 'function') return firestoreModule.firestore();
    return firestoreModule;
  } catch (e) {
    console.error('Failed to load @react-native-firebase/firestore:', e);
    throw e;
  }
};

export const firestore = new Proxy({} as any, {
  get(_target, prop) {
    const db = getDb();
    return db ? db[prop] : undefined;
  },
});

const currentUserId = (): string => {
  const authInstance = getAuth();
  const uid = authInstance?.currentUser?.uid;
  if (!uid) throw new Error('Faça login para acessar seus dados.');
  return uid;
};

const userCollection = (name: string) => {
  const db = getDb();
  if (!db || typeof db.collection !== 'function') throw new Error('Firestore DB não inicializado corretamente.');
  return db.collection('users').doc(currentUserId()).collection(name);
};

const userDocument = (collectionName: string, id: string) => {
  return userCollection(collectionName).doc(id);
};

const getDocs = async (collRef: any) => collRef.get();
const getDoc = async (docRef: any) => docRef.get();
const setDoc = async (docRef: any, data: any, options?: any) => docRef.set(data, options);
const updateDoc = async (docRef: any, data: any) => docRef.update(data);
const deleteDoc = async (docRef: any) => docRef.delete();
const writeBatch = () => {
  const db = getDb();
  if (!db || typeof db.batch !== 'function') throw new Error('Firestore DB não inicializado corretamente.');
  return db.batch();
};
const doc = (collRef: any, id?: string) => (id ? collRef.doc(id) : collRef.doc());

const getFieldValue = () => {
  try {
    const mod = require('@react-native-firebase/firestore');
    if (mod?.FieldValue) return mod.FieldValue;
    if (mod?.default?.FieldValue) return mod.default.FieldValue;
    const db = getDb();
    return db?.FieldValue;
  } catch {
    return null;
  }
};

const increment = (n: number) => {
  try {
    const fv = getFieldValue();
    return fv ? fv.increment(n) : n;
  } catch {
    return n;
  }
};

const serverTimestamp = () => {
  try {
    const fv = getFieldValue();
    return fv ? fv.serverTimestamp() : new Date();
  } catch {
    return new Date();
  }
};

const toDateString = (value: any): string | null => {
  if (!value) return null;
  const date = typeof value.toDate === 'function' ? value.toDate() : new Date(value);
  return date.toISOString().slice(0, 10);
};

const accountFromDoc = (snapshot: any) => {
  const data = snapshot.data() || {};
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
  const data = snapshot.data() || {};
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

const transactionFromDoc = (
  snapshot: any,
  accountNames: Map<string, string>,
  categories: Map<string, any>,
) => {
  const data = snapshot.data() || {};
  const category = data.categoryId ? categories.get(data.categoryId) : null;
  return {
    id: snapshot.id,
    account_id: data.accountId,
    destination_account_id: data.destinationAccountId ?? null,
    description: data.description,
    amount_cents: data.amountCents,
    type: data.type,
    transaction_date: toDateString(data.transactionDate) ?? new Date().toISOString().slice(0, 10),
    settlement_date: toDateString(data.settlementDate),
    status: data.status,
    category_id: data.categoryId ?? null,
    category_name: category?.name ?? data.categoryName ?? null,
    category_icon: category?.icon ?? data.categoryIcon ?? null,
    category_color: category?.color ?? data.categoryColor ?? null,
    account_name: accountNames.get(data.accountId) ?? 'Conta',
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
  { id: 'default_expense_food', name: 'Alimentação', icon: 'cutlery', color: '#EF4444', type: 'expense' },
  { id: 'default_expense_home', name: 'Moradia', icon: 'home', color: '#F59E0B', type: 'expense' },
  { id: 'default_expense_transport', name: 'Transporte', icon: 'car', color: '#3B82F6', type: 'expense' },
  { id: 'default_expense_health', name: 'Saúde', icon: 'heart', color: '#10B981', type: 'expense' },
  { id: 'default_expense_education', name: 'Educação', icon: 'book', color: '#8B5CF6', type: 'expense' },
  { id: 'default_expense_leisure', name: 'Lazer', icon: 'film', color: '#EC4899', type: 'expense' },
  { id: 'default_expense_subscriptions', name: 'Assinaturas', icon: 'refresh', color: '#6366F1', type: 'expense' },
  { id: 'default_expense_shopping', name: 'Compras', icon: 'shopping-bag', color: '#14B8A6', type: 'expense' },
  { id: 'default_expense_taxes', name: 'Impostos', icon: 'file-text', color: '#6B7280', type: 'expense' },
  { id: 'default_expense_investments', name: 'Investimentos', icon: 'line-chart', color: '#059669', type: 'expense' },
  { id: 'default_income_salary', name: 'Salário', icon: 'briefcase', color: '#10B981', type: 'income' },
  { id: 'default_income_extra', name: 'Renda Extra', icon: 'plus-circle', color: '#34D399', type: 'income' },
  { id: 'default_income_yield', name: 'Rendimentos', icon: 'dollar', color: '#059669', type: 'income' },
  { id: 'default_income_other', name: 'Outras Receitas', icon: 'arrow-circle-down', color: '#6EE7B7', type: 'income' },
  { id: 'default_transfer', name: 'Transferência', icon: 'repeat', color: '#64748B', type: 'transfer' },
];

export async function ensureFirebaseUserProfile(user: {
  uid: string;
  email: string | null;
  displayName: string | null;
  emailVerified: boolean;
}) {
  if (!user.email) throw new Error('A conta Firebase precisa ter um e-mail.');
  const db = getDb();
  if (!db || typeof db.collection !== 'function') throw new Error('Firestore não inicializado.');

  const profileRef = db.collection('users').doc(user.uid);
  let profileSnapshot: any = null;
  try {
    if (typeof profileRef.get === 'function') {
      profileSnapshot = await profileRef.get();
    }
  } catch (e) {
    console.error('Error fetching profile snapshot:', e);
  }

  if (!profileSnapshot || !profileSnapshot.exists) {
    const batch = db.batch();
    batch.set(profileRef, {
      id: user.uid,
      email: user.email.toLowerCase(),
      fullName: user.displayName || user.email.split('@')[0],
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    for (const cat of DEFAULT_CATEGORIES) {
      batch.set(db.collection('users').doc(user.uid).collection('categories').doc(cat.id), {
        id: cat.id,
        userId: user.uid,
        parentId: null,
        name: cat.name,
        icon: cat.icon,
        color: cat.color,
        type: cat.type,
        isSystemDefault: true,
        createdAt: serverTimestamp(),
      });
    }

    await batch.commit();
  }

  const updatedProfile = await profileRef.get();
  const data = updatedProfile.data() || {};
  return {
    id: user.uid,
    email: data.email || user.email,
    full_name: data.fullName || user.displayName || user.email.split('@')[0],
    created_at: toDateString(data.createdAt) ?? new Date().toISOString(),
  };
}

export async function listAccounts() {
  const [accountSnapshot, transactionSnapshot] = await Promise.all([
    getDocs(userCollection('accounts')),
    getDocs(userCollection('transactions')),
  ]);

  const now = new Date();
  const todayDateString = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

  const cumulativeDeltas = new Map<string, number>();

  for (const docSnapshot of transactionSnapshot.docs) {
    const tx = docSnapshot.data() || {};
    const txDateStr = toDateString(tx.transactionDate) ?? '';
    const isPastOrToday = txDateStr !== '' && txDateStr <= todayDateString;
    const isConfirmed = tx.status === 'confirmed';

    if (isPastOrToday || isConfirmed) {
      const amount = (tx.amountCents as number) ?? 0;
      const accountId = tx.accountId as string;
      const destinationId = tx.destinationAccountId as string | null | undefined;
      const type = tx.type as string;

      if (type === 'income') {
        cumulativeDeltas.set(accountId, (cumulativeDeltas.get(accountId) ?? 0) + amount);
      } else if (type === 'expense') {
        cumulativeDeltas.set(accountId, (cumulativeDeltas.get(accountId) ?? 0) - amount);
      } else if (type === 'transfer') {
        cumulativeDeltas.set(accountId, (cumulativeDeltas.get(accountId) ?? 0) - amount);
        if (destinationId) {
          cumulativeDeltas.set(destinationId, (cumulativeDeltas.get(destinationId) ?? 0) + amount);
        }
      }
    }
  }

  return accountSnapshot.docs
    .map(accountFromDoc)
    .filter((account: any) => account.is_active)
    .map((account: any) => {
      const initial = (account as any).initial_balance_cents ?? account.balance_cents;
      const delta = cumulativeDeltas.get(account.id) ?? 0;
      return {
        ...account,
        balance_cents: initial + delta,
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
  const accountRef = doc(userCollection('accounts'));
  const id = accountRef.id;
  const data = {
    id,
    userId: currentUserId(),
    name: input.name.trim(),
    accountType: input.account_type,
    balanceCents: input.initial_balance_cents,
    initialBalanceCents: input.initial_balance_cents,
    currency: input.currency ?? 'BRL',
    color: input.color ?? null,
    isManual: true,
    isActive: true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  await setDoc(accountRef, data);
  return accountFromDoc({ id, data: () => data });
}

export async function updateAccount(id: string, patchInput: {
  name?: string;
  account_type?: string;
  color?: string;
  balance_cents?: number;
}) {
  const patch: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };
  if (typeof patchInput.name === 'string') patch.name = patchInput.name.trim();
  if (typeof patchInput.account_type === 'string') patch.accountType = patchInput.account_type;
  if (typeof patchInput.color === 'string') patch.color = patchInput.color;
  if (typeof patchInput.balance_cents === 'number') {
    patch.balanceCents = patchInput.balance_cents;
    patch.initialBalanceCents = patchInput.balance_cents;
  }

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
    .filter((category: any) => !type || category.type === type)
    .sort((a: any, b: any) => Number(b.is_system_default) - Number(a.is_system_default) || a.name.localeCompare(b.name));
}

export async function createCategory(input: {
  name: string;
  icon?: string;
  color?: string;
  type: string;
  parent_id?: string;
}) {
  const categoryRef = doc(userCollection('categories'));
  const id = categoryRef.id;
  await setDoc(categoryRef, {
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
  const accountNames = new Map<string, string>(
    accountSnapshot.docs.map((item: any) => [item.id, item.data()?.name ?? '']),
  );
  const categories = new Map<string, any>(
    categorySnapshot.docs.map((item: any) => [item.id, categoryFromDoc(item)]),
  );
  return transactionSnapshot.docs
    .map((item: any) => transactionFromDoc(item, accountNames, categories))
    .filter((item: any) => !filters?.startDate || item.transaction_date >= filters.startDate)
    .filter((item: any) => !filters?.endDate || item.transaction_date <= filters.endDate)
    .filter((item: any) => !filters?.categoryId || item.category_id === filters.categoryId)
    .filter((item: any) => !filters?.type || item.type === filters.type)
    .sort((a: any, b: any) => b.transaction_date.localeCompare(a.transaction_date));
}

function balanceDelta(transaction: Record<string, any>) {
  const deltas = new Map<string, number>();
  if (transaction.status !== 'confirmed') return deltas;
  const amount = transaction.amount_cents as number;
  const accountId = transaction.account_id as string;
  const destinationId = transaction.destination_account_id as string | null | undefined;
  if (transaction.type === 'income') deltas.set(accountId, amount);
  else if (transaction.type === 'expense') deltas.set(accountId, -amount);
  else if (transaction.type === 'transfer') {
    deltas.set(accountId, -amount);
    if (destinationId) deltas.set(destinationId, amount);
  }
  return deltas;
}

export async function createTransaction(input: {
  account_id?: string;
  destination_account_id?: string;
  category_id?: string;
  amount_cents: number;
  type: 'income' | 'expense' | 'transfer';
  description: string;
  transaction_date?: string;
  notes?: string;
  recurrence_type?: string;
  recurrence_interval?: number;
  recurrence_count?: number;
  recurrence_end_date?: string;
  installment_number?: number;
  total_installments?: number;
}) {
  const accounts = await listAccounts();
  const primaryAccountId = input.account_id ?? accounts[0]?.id;
  if (!primaryAccountId) throw new Error('Crie uma conta primeiro para registrar um lançamento.');

  const txDate = input.transaction_date ?? new Date().toISOString().slice(0, 10);
  const todayStr = new Date().toISOString().slice(0, 10);

  const isInstallments = input.recurrence_type === 'installments' && (input.total_installments ?? 0) > 1;
  const count = isInstallments ? input.total_installments! : input.recurrence_count ?? 1;

  const baseDate = new Date(`${txDate}T12:00:00`);
  const batch = writeBatch();

  let rootId = '';
  const createdTransactions: any[] = [];

  for (let i = 0; i < count; i++) {
    const occurrenceDate = new Date(baseDate);

    if (input.recurrence_type === 'daily') {
      occurrenceDate.setDate(baseDate.getDate() + i * (input.recurrence_interval ?? 1));
    } else if (input.recurrence_type === 'weekly') {
      occurrenceDate.setDate(baseDate.getDate() + i * 7 * (input.recurrence_interval ?? 1));
    } else if (input.recurrence_type === 'yearly') {
      occurrenceDate.setFullYear(baseDate.getFullYear() + i * (input.recurrence_interval ?? 1));
    } else if (input.recurrence_type === 'monthly' || isInstallments) {
      occurrenceDate.setMonth(baseDate.getMonth() + i * (input.recurrence_interval ?? 1));
    }

    const occurrenceDateStr = occurrenceDate.toISOString().slice(0, 10);
    const occurrenceStatus = occurrenceDateStr > todayStr ? 'pending' : 'confirmed';

    const txRef = doc(userCollection('transactions'));
    const txId = txRef.id;
    if (i === 0) rootId = txId;

    const txData: Record<string, unknown> = {
      id: txId,
      userId: currentUserId(),
      accountId: primaryAccountId,
      destinationAccountId: input.type === 'transfer' ? input.destination_account_id ?? null : null,
      categoryId: input.type === 'transfer' ? null : input.category_id ?? null,
      amountCents: input.amount_cents,
      type: input.type,
      description: isInstallments ? `${input.description.trim()} (${i + 1}/${count})` : input.description.trim(),
      transactionDate: occurrenceDate,
      settlementDate: occurrenceStatus === 'confirmed' ? occurrenceDate : null,
      status: occurrenceStatus,
      notes: input.notes?.trim() ?? null,
      recurrenceType: input.recurrence_type && input.recurrence_type !== 'none' ? input.recurrence_type : null,
      recurrenceInterval: input.recurrence_interval ?? null,
      recurrenceCount: count,
      recurrenceEndDate: input.recurrence_end_date ? new Date(`${input.recurrence_end_date}T12:00:00`) : null,
      parentTransactionId: i === 0 ? null : rootId,
      installmentNumber: isInstallments ? i + 1 : null,
      totalInstallments: isInstallments ? count : null,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    batch.set(txRef, txData);
    createdTransactions.push({ id: txId, data: () => txData });
  }

  await batch.commit();

  return transactionFromDoc(
    createdTransactions[0],
    new Map(accounts.map((acc: any) => [acc.id, acc.name])),
    new Map((await listCategories()).map((cat: any) => [cat.id, cat])),
  );
}

export async function updateTransaction(id: string, patchInput: {
  account_id?: string;
  destination_account_id?: string;
  category_id?: string;
  amount_cents?: number;
  type?: 'income' | 'expense' | 'transfer';
  description?: string;
  transaction_date?: string;
  notes?: string;
  recurrence_type?: string;
  recurrence_interval?: number;
  recurrence_count?: number;
  recurrence_end_date?: string;
  scope?: 'single' | 'future' | 'all';
}) {
  const transactionSnapshot = await getDocs(userCollection('transactions'));
  const targetSnapshot = transactionSnapshot.docs.find((item: any) => item.id === id);
  if (!targetSnapshot) throw new Error('Lançamento não encontrado.');

  const targetData = targetSnapshot.data() || {};
  const scope = patchInput.scope ?? 'single';
  const isRecurring = Boolean(targetData.recurrenceType || targetData.parentTransactionId);
  const rootId = targetData.parentTransactionId || targetSnapshot.id;

  const series = isRecurring
    ? transactionSnapshot.docs.filter((item: any) => {
        const d = item.data() || {};
        return item.id === rootId || d.parentTransactionId === rootId;
      })
    : [targetSnapshot];

  const targetDate = toDateString(targetData.transactionDate) ?? '';
  const targets = scope === 'all'
    ? series
    : scope === 'future' && isRecurring
      ? series.filter((item: any) => (toDateString(item.data()?.transactionDate) ?? '') >= targetDate)
      : [targetSnapshot];

  const batch = writeBatch();

  for (const docSnapshot of targets) {
    const patch: Record<string, unknown> = {
      updatedAt: serverTimestamp(),
    };

    if (typeof patchInput.description === 'string') patch.description = patchInput.description.trim();
    if (typeof patchInput.amount_cents === 'number') patch.amountCents = patchInput.amount_cents;
    if (typeof patchInput.type === 'string') patch.type = patchInput.type;
    if (typeof patchInput.category_id !== 'undefined') patch.categoryId = patchInput.category_id;
    if (typeof patchInput.account_id === 'string') patch.accountId = patchInput.account_id;
    if (typeof patchInput.destination_account_id !== 'undefined') patch.destinationAccountId = patchInput.destination_account_id;
    if (typeof patchInput.notes !== 'undefined') patch.notes = patchInput.notes?.trim() ?? null;

    if (patchInput.transaction_date && scope === 'single') {
      const newDate = new Date(`${patchInput.transaction_date}T12:00:00`);
      const todayStr = new Date().toISOString().slice(0, 10);
      patch.transactionDate = newDate;
      patch.status = patchInput.transaction_date > todayStr ? 'pending' : 'confirmed';
      patch.settlementDate = patch.status === 'confirmed' ? newDate : null;
    }

    batch.update(userDocument('transactions', docSnapshot.id), patch);
  }

  await batch.commit();
}

export async function deleteTransaction(id: string, scope: 'single' | 'future' | 'all' = 'single') {
  const transactionSnapshot = await getDocs(userCollection('transactions'));
  const targetSnapshot = transactionSnapshot.docs.find((item: any) => item.id === id);
  if (!targetSnapshot) return;

  const targetData = targetSnapshot.data() || {};
  const isRecurring = Boolean(targetData.recurrenceType || targetData.parentTransactionId);
  const rootId = targetData.parentTransactionId || targetSnapshot.id;
  const series = isRecurring
    ? transactionSnapshot.docs.filter((item: any) => {
        const itemData = item.data() || {};
        return item.id === rootId || itemData.parentTransactionId === rootId;
      })
    : [targetSnapshot];

  const targetDate = toDateString(targetData.transactionDate) ?? '';
  const toDelete = scope === 'all'
    ? series
    : scope === 'future' && isRecurring
      ? series.filter((item: any) => (toDateString(item.data()?.transactionDate) ?? '') >= targetDate)
      : [targetSnapshot];
  const deletedIds = new Set(toDelete.map((item: any) => item.id));
  const remaining = series
    .filter((item: any) => !deletedIds.has(item.id))
    .sort((a: any, b: any) =>
      (toDateString(a.data()?.transactionDate) ?? '').localeCompare(toDateString(b.data()?.transactionDate) ?? ''),
    );

  const batch = writeBatch();

  for (const item of toDelete) {
    batch.delete(userDocument('transactions', item.id));
  }

  if (isRecurring && remaining.length > 0) {
    const newRootId = remaining[0].id;
    remaining.forEach((item: any, index: number) => {
      const itemData = item.data() || {};
      const updates: Record<string, unknown> = {
        parentTransactionId: index === 0 ? null : newRootId,
        updatedAt: serverTimestamp(),
      };
      if (itemData.recurrenceType === 'installments') {
        updates.installmentNumber = index + 1;
      }
      batch.update(userDocument('transactions', item.id), updates);
    });
  }

  await batch.commit();
}

export async function getDashboard(year?: number, month?: number) {
  const [transactionSnapshot, accountSnapshot, categorySnapshot] = await Promise.all([
    getDocs(userCollection('transactions')),
    getDocs(userCollection('accounts')),
    getDocs(userCollection('categories')),
  ]);

  const now = new Date();
  const targetYear = year ?? now.getFullYear();
  const targetMonth = month ?? now.getMonth() + 1;

  const targetMonthKey = `${targetYear}-${String(targetMonth).padStart(2, '0')}`;
  const endOfMonthDay = new Date(targetYear, targetMonth, 0).getDate();
  const targetMonthEndDateStr = `${targetMonthKey}-${String(endOfMonthDay).padStart(2, '0')}`;

  const prevMonthDate = new Date(targetYear, targetMonth - 2, 1);
  const prevYear = prevMonthDate.getFullYear();
  const prevMonth = prevMonthDate.getMonth() + 1;
  const prevMonthKey = `${prevYear}-${String(prevMonth).padStart(2, '0')}`;

  let monthIncomeCents = 0;
  let monthExpenseCents = 0;
  let prevIncomeCents = 0;
  let prevExpenseCents = 0;

  const categoryTotals = new Map<string, { name: string; icon: string; color: string; amountCents: number }>();
  const cumulativeDeltas = new Map<string, number>();

  const accountNames = new Map<string, string>(
    accountSnapshot.docs.map((item: any) => [item.id, item.data()?.name ?? '']),
  );
  const categories = new Map<string, any>(
    categorySnapshot.docs.map((item: any) => [item.id, categoryFromDoc(item)]),
  );

  const monthTransactions: any[] = [];

  for (const docSnapshot of transactionSnapshot.docs) {
    const tx = docSnapshot.data() || {};
    const txDateStr = toDateString(tx.transactionDate) ?? '';
    const isPastOrTargetMonthEnd = txDateStr !== '' && txDateStr <= targetMonthEndDateStr;
    const isConfirmed = tx.status === 'confirmed';

    if (isPastOrTargetMonthEnd || isConfirmed) {
      const amount = (tx.amountCents as number) ?? 0;
      const accountId = tx.accountId as string;
      const destinationId = tx.destinationAccountId as string | null | undefined;
      const type = tx.type as string;

      if (type === 'income') {
        cumulativeDeltas.set(accountId, (cumulativeDeltas.get(accountId) ?? 0) + amount);
      } else if (type === 'expense') {
        cumulativeDeltas.set(accountId, (cumulativeDeltas.get(accountId) ?? 0) - amount);
      } else if (type === 'transfer') {
        cumulativeDeltas.set(accountId, (cumulativeDeltas.get(accountId) ?? 0) - amount);
        if (destinationId) {
          cumulativeDeltas.set(destinationId, (cumulativeDeltas.get(destinationId) ?? 0) + amount);
        }
      }
    }

    if (txDateStr.startsWith(targetMonthKey)) {
      monthTransactions.push(transactionFromDoc(docSnapshot, accountNames, categories));
      const amount = (tx.amountCents as number) ?? 0;
      const type = tx.type as string;

      if (type === 'income') {
        monthIncomeCents += amount;
      } else if (type === 'expense') {
        monthExpenseCents += amount;
        const cat = categories.get(tx.categoryId);
        const catKey = tx.categoryId ?? 'other';
        const current = categoryTotals.get(catKey) ?? {
          name: cat?.name ?? 'Outros',
          icon: cat?.icon ?? 'tag',
          color: cat?.color ?? '#6B7280',
          amountCents: 0,
        };
        current.amountCents += amount;
        categoryTotals.set(catKey, current);
      }
    }

    if (txDateStr.startsWith(prevMonthKey)) {
      const amount = (tx.amountCents as number) ?? 0;
      const type = tx.type as string;
      if (type === 'income') prevIncomeCents += amount;
      if (type === 'expense') prevExpenseCents += amount;
    }
  }

  const activeAccounts = accountSnapshot.docs.map(accountFromDoc).filter((acc: any) => acc.is_active);
  const totalBalanceCents = activeAccounts.reduce((sum: number, acc: any) => {
    const initial = acc.initial_balance_cents ?? acc.balance_cents;
    const delta = cumulativeDeltas.get(acc.id) ?? 0;
    return sum + (initial + delta);
  }, 0);

  const spendingByCategory = Array.from(categoryTotals.entries())
    .map(([catId, val]) => ({
      category_id: catId === 'other' ? null : catId,
      category_name: val.name,
      icon: val.icon,
      color: val.color,
      amount_cents: val.amountCents,
      percentage: monthExpenseCents > 0 ? (val.amountCents / monthExpenseCents) * 100 : 0,
    }))
    .sort((a, b) => b.amount_cents - a.amount_cents);

  const recentTransactions = monthTransactions
    .sort((a, b) => b.transaction_date.localeCompare(a.transaction_date))
    .slice(0, 10);

  const calcGrowth = (curr: number, prev: number) => {
    if (prev === 0) return null;
    return ((curr - prev) / prev) * 100;
  };

  return {
    total_balance_cents: totalBalanceCents,
    month_income_cents: monthIncomeCents,
    month_expense_cents: monthExpenseCents,
    month_net_cents: monthIncomeCents - monthExpenseCents,
    year: targetYear,
    month: targetMonth,
    comparison_previous_month: {
      previous_income_cents: prevIncomeCents,
      previous_expense_cents: prevExpenseCents,
      income_growth_pct: calcGrowth(monthIncomeCents, prevIncomeCents),
      expense_growth_pct: calcGrowth(monthExpenseCents, prevExpenseCents),
    },
    spending_by_category: spendingByCategory,
    recent_transactions: recentTransactions,
  };
}
