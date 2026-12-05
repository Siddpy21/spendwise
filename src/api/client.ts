import type {
  AnalyticsSummary,
  Category,
  CategoryBudgetItem,
  DashboardSummary,
  DetectionResult,
  NotificationRecord,
  Transaction,
  TransactionType,
  UserProfile,
} from '../types';

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: {
      'Content-Type': 'application/json',
      ...(options?.headers || {}),
    },
    ...options,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((data as { error?: string }).error || `Request failed (${res.status})`);
  }
  return data as T;
}

export const api = {
  getUser: () => request<UserProfile>('/api/user'),
  updateUser: (payload: Partial<UserProfile>) =>
    request<UserProfile>('/api/user', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  getDashboard: (month: string) =>
    request<DashboardSummary>(`/api/dashboard?month=${encodeURIComponent(month)}`),

  getAnalytics: (month: string) =>
    request<AnalyticsSummary>(`/api/analytics?month=${encodeURIComponent(month)}`),

  listTransactions: (params?: {
    search?: string;
    month?: string;
    startDate?: string;
    endDate?: string;
    categoryId?: string;
    paymentMethod?: string;
    type?: string;
  }) => {
    const query = new URLSearchParams();
    if (params) {
      Object.entries(params).forEach(([k, v]) => {
        if (v) query.set(k, v);
      });
    }
    const qs = query.toString();
    return request<Transaction[]>(`/api/transactions${qs ? `?${qs}` : ''}`);
  },

  createTransaction: (payload: {
    title: string;
    amount: number;
    date: string;
    categoryId: number | null;
    paymentMethod: string;
    type: TransactionType;
    sourceApp?: string;
    notes?: string;
  }) =>
    request<Transaction>('/api/transactions', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateTransaction: (
    id: number,
    payload: Partial<{
      title: string;
      amount: number;
      date: string;
      categoryId: number | null;
      paymentMethod: string;
      type: TransactionType;
      notes: string;
    }>
  ) =>
    request<Transaction>(`/api/transactions/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  deleteTransaction: (id: number) =>
    request<{ success: boolean }>(`/api/transactions/${id}`, {
      method: 'DELETE',
    }),

  listCategories: () => request<Category[]>('/api/categories'),
  createCategory: (payload: {
    name: string;
    icon: string;
    color: string;
    budgetLimit?: number;
    month?: string;
  }) =>
    request<Category>('/api/categories', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateCategory: (id: number, payload: { name: string; icon: string; color: string }) =>
    request<Category>(`/api/categories/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  deleteCategory: (id: number) =>
    request<{ success: boolean }>(`/api/categories/${id}`, {
      method: 'DELETE',
    }),

  setMonthlyBudget: (month: string, limitAmount: number) =>
    request<{ month: string; limitAmount: number }>('/api/budgets/monthly', {
      method: 'PUT',
      body: JSON.stringify({ month, limitAmount }),
    }),

  setCategoryBudget: (month: string, categoryId: number, limitAmount: number) =>
    request<CategoryBudgetItem[]>('/api/budgets/category', {
      method: 'PUT',
      body: JSON.stringify({ month, categoryId, limitAmount }),
    }),

  parseNotification: (
    rawText: string,
    sourceApp?: string,
    queueAsPending = false
  ) =>
    request<DetectionResult>('/api/notifications/parse', {
      method: 'POST',
      body: JSON.stringify({ rawText, sourceApp, queueAsPending }),
    }),

  listPendingNotifications: () =>
    request<NotificationRecord[]>('/api/notifications/pending'),

  ingestAndroidWebhook: (payload: {
    packageName: string;
    title: string;
    text: string;
  }) =>
    request<DetectionResult>('/api/notifications/ingest', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  confirmNotification: (payload: {
    rawText: string;
    sourceApp: string;
    amount: number;
    merchant: string;
    date: string;
    paymentMethod: string;
    type: TransactionType;
    categoryId: number | null;
    categoryName: string;
    allowDuplicate?: boolean;
    pendingId?: number;
  }) =>
    request<{ transaction: Transaction; notification: NotificationRecord }>(
      '/api/notifications/confirm',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),

  ignoreNotification: (payload: {
    rawText: string;
    sourceApp: string;
    parsedAmount: number;
    parsedMerchant: string;
    parsedDate: string;
    parsedPaymentMethod: string;
    parsedType: TransactionType;
    suggestedCategory: string;
    pendingId?: number;
  }) =>
    request<NotificationRecord>('/api/notifications/ignore', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  listNotificationHistory: () =>
    request<NotificationRecord[]>('/api/notifications/history'),

  exportAllData: () => request<Record<string, unknown>>('/api/export'),
  clearData: () =>
    request<{ success: boolean }>('/api/data/clear', { method: 'POST' }),
  resetDemoData: () =>
    request<{ success: boolean }>('/api/data/reset-demo', { method: 'POST' }),
};
