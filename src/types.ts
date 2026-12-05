export type CurrencyCode = 'INR' | 'USD' | 'EUR' | 'GBP';

export type TransactionType = 'income' | 'expense';

export type NotificationStatus =
  | 'pending'
  | 'confirmed'
  | 'ignored'
  | 'duplicate_blocked';

export type NavTab =
  | 'dashboard'
  | 'notifications'
  | 'transactions'
  | 'budgets'
  | 'analytics'
  | 'categories'
  | 'android'
  | 'settings';

export interface UserProfile {
  id: number;
  name: string;
  email: string;
  currency: CurrencyCode;
  monthlyIncomeGoal: number;
  notificationAutoDetect: boolean;
  duplicateProtection: boolean;
  enabledSources: string[];
  budgetWarningPct: number;
  budgetHighPct: number;
  privacyLocalOnly: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Category {
  id: number;
  userId: number;
  name: string;
  icon: string;
  color: string;
  isDefault: boolean;
  createdAt: string;
}

export interface Transaction {
  id: number;
  userId: number;
  categoryId: number | null;
  categoryName: string;
  categoryColor: string;
  categoryIcon: string;
  title: string;
  amount: number;
  date: string;
  paymentMethod: string;
  type: TransactionType;
  sourceApp: string;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface CategoryBudgetItem {
  id: number | null;
  categoryId: number;
  categoryName: string;
  categoryColor: string;
  categoryIcon: string;
  month: string;
  limitAmount: number;
  spentAmount: number;
  remainingAmount: number;
  percentage: number;
  alertLevel: 'ok' | 'warning' | 'high' | 'exceeded';
}

export interface ParsedNotification {
  rawText: string;
  fingerprint: string;
  sourceApp: string;
  amount: number;
  merchant: string;
  date: string;
  paymentMethod: string;
  type: TransactionType;
  suggestedCategory: string;
  suggestionReason: string;
  confidence: number;
}

export interface DetectionResult {
  parsed: ParsedNotification;
  isDuplicate: boolean;
  duplicateReason?: string;
  pendingId?: number;
}

export interface NotificationRecord {
  id: number;
  userId: number;
  rawText: string;
  fingerprint: string;
  sourceApp: string;
  parsedAmount: number;
  parsedMerchant: string;
  parsedDate: string;
  parsedPaymentMethod: string;
  parsedType: TransactionType;
  suggestedCategory: string;
  status: NotificationStatus;
  transactionId: number | null;
  createdAt: string;
}

export interface DashboardSummary {
  month: string;
  totalBudget: number;
  totalExpenses: number;
  totalIncome: number;
  remainingBalance: number;
  totalSavings: number;
  budgetPercentage: number;
  budgetAlertLevel: 'ok' | 'warning' | 'high' | 'exceeded';
  dailyExpenses: Array<{ day: string; date: string; expenses: number; income: number }>;
  incomeVsExpense: Array<{ month: string; label: string; income: number; expense: number }>;
  categoryBreakdown: Array<{
    categoryId: number | null;
    name: string;
    color: string;
    icon: string;
    amount: number;
    percentage: number;
  }>;
  recentTransactions: Transaction[];
  categoryBudgets: CategoryBudgetItem[];
}

export interface AnalyticsSummary {
  month: string;
  previousMonth: string;
  weeklySpending: Array<{ label: string; amount: number }>;
  monthlySpending: Array<{ month: string; label: string; expenses: number; income: number }>;
  categoryExpenses: Array<{
    name: string;
    color: string;
    amount: number;
    count: number;
    percentage: number;
  }>;
  highestSpendingCategory: {
    name: string;
    color: string;
    amount: number;
    percentage: number;
  } | null;
  averageDailySpending: number;
  currentMonthTotal: number;
  previousMonthTotal: number;
  monthOverMonthDeltaPct: number;
  paymentMethodBreakdown: Array<{ method: string; amount: number; count: number }>;
}
