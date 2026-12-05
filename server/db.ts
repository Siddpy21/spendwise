import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type { Category, UserProfile } from './types.js';

export const DEFAULT_CATEGORIES = [
  { name: 'Food & Dining', icon: 'Utensils', color: '#F97316', isDefault: true },
  { name: 'Shopping', icon: 'ShoppingBag', color: '#6366F1', isDefault: true },
  { name: 'Transportation', icon: 'Car', color: '#0EA5E9', isDefault: true },
  { name: 'Entertainment', icon: 'Film', color: '#EC4899', isDefault: true },
  { name: 'Education', icon: 'GraduationCap', color: '#1E3A8A', isDefault: true },
  { name: 'Bills & Utilities', icon: 'Zap', color: '#F59E0B', isDefault: true },
  { name: 'Healthcare', icon: 'HeartPulse', color: '#10B981', isDefault: true },
  { name: 'Others', icon: 'MoreHorizontal', color: '#64748B', isDefault: true },
];

let dbInstance: DatabaseSync | null = null;

export function getDbPath(): string {
  const configured = process.env.SQLITE_DB_PATH || './data/spendwise.db';
  return path.resolve(process.cwd(), configured);
}

export function getDb(): DatabaseSync {
  if (dbInstance) return dbInstance;

  const dbPath = getDbPath();
  if (dbPath !== ':memory:') {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  }

  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA foreign_keys = ON;');
  initializeSchema(db);
  seedInitialData(db);
  dbInstance = db;
  return db;
}

export function createTestDb(): DatabaseSync {
  const db = new DatabaseSync(':memory:');
  db.exec('PRAGMA foreign_keys = ON;');
  initializeSchema(db);
  seedInitialData(db);
  return db;
}

export function initializeSchema(db: DatabaseSync): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      currency TEXT NOT NULL DEFAULT 'INR' CHECK (currency IN ('INR', 'USD', 'EUR', 'GBP')),
      monthly_income_goal REAL NOT NULL DEFAULT 60000,
      notification_auto_detect INTEGER NOT NULL DEFAULT 1,
      duplicate_protection INTEGER NOT NULL DEFAULT 1,
      enabled_sources TEXT NOT NULL DEFAULT '["Google Pay","PhonePe","Paytm","Bank SMS"]',
      budget_warning_pct INTEGER NOT NULL DEFAULT 70 CHECK (budget_warning_pct BETWEEN 10 AND 95),
      budget_high_pct INTEGER NOT NULL DEFAULT 90 CHECK (budget_high_pct BETWEEN 20 AND 100),
      privacy_local_only INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      icon TEXT NOT NULL DEFAULT 'Tag',
      color TEXT NOT NULL DEFAULT '#6366F1',
      is_default INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      UNIQUE(user_id, name)
    );

    CREATE TABLE IF NOT EXISTS transactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      category_id INTEGER REFERENCES categories(id) ON DELETE SET NULL,
      title TEXT NOT NULL,
      amount REAL NOT NULL CHECK (amount > 0),
      date TEXT NOT NULL,
      payment_method TEXT NOT NULL,
      type TEXT NOT NULL CHECK (type IN ('income', 'expense')),
      source_app TEXT NOT NULL DEFAULT 'Manual',
      notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS monthly_budgets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      month TEXT NOT NULL,
      limit_amount REAL NOT NULL CHECK (limit_amount >= 0),
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      UNIQUE(user_id, month)
    );

    CREATE TABLE IF NOT EXISTS category_budgets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      category_id INTEGER NOT NULL REFERENCES categories(id) ON DELETE CASCADE,
      month TEXT NOT NULL,
      limit_amount REAL NOT NULL CHECK (limit_amount >= 0),
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      UNIQUE(user_id, category_id, month)
    );

    CREATE TABLE IF NOT EXISTS notification_records (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      raw_text TEXT NOT NULL,
      fingerprint TEXT NOT NULL,
      source_app TEXT NOT NULL,
      parsed_amount REAL NOT NULL,
      parsed_merchant TEXT NOT NULL,
      parsed_date TEXT NOT NULL,
      parsed_payment_method TEXT NOT NULL,
      parsed_type TEXT NOT NULL CHECK (parsed_type IN ('income', 'expense')),
      suggested_category TEXT NOT NULL,
      status TEXT NOT NULL CHECK (status IN ('pending', 'confirmed', 'ignored', 'duplicate_blocked')),
      transaction_id INTEGER REFERENCES transactions(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_transactions_user_date ON transactions(user_id, date DESC);
    CREATE INDEX IF NOT EXISTS idx_notification_fingerprint ON notification_records(user_id, fingerprint);
  `);
}

function formatMonth(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

function shiftMonthDate(base: Date, monthOffset: number, day: number): string {
  const target = new Date(base.getFullYear(), base.getMonth() + monthOffset, 1);
  const maxDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
  const clampedDay = Math.min(day, maxDay);
  const yyyy = target.getFullYear();
  const mm = String(target.getMonth() + 1).padStart(2, '0');
  const dd = String(clampedDay).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export function seedInitialData(db: DatabaseSync): void {
  const existingUser = db.prepare('SELECT id FROM users LIMIT 1').get() as
    | { id: number }
    | undefined;
  if (existingUser) return;

  const nowIso = new Date().toISOString();
  const userInsert = db
    .prepare(
      `INSERT INTO users (
        name, email, currency, monthly_income_goal,
        notification_auto_detect, duplicate_protection, enabled_sources,
        budget_warning_pct, budget_high_pct, privacy_local_only,
        created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      'Aarav Sharma',
      'aarav.sharma@btech.edu.in',
      'INR',
      65000,
      1,
      1,
      JSON.stringify(['Google Pay', 'PhonePe', 'Paytm', 'Bank SMS']),
      70,
      90,
      1,
      nowIso,
      nowIso
    );

  const userId = Number(userInsert.lastInsertRowid);
  seedUserDefaultsAndDemo(db, userId);
}

export function seedUserDefaultsAndDemo(db: DatabaseSync, userId: number): void {
  const nowIso = new Date().toISOString();
  const insertCat = db.prepare(
    `INSERT OR IGNORE INTO categories (user_id, name, icon, color, is_default, created_at)
     VALUES (?, ?, ?, ?, ?, ?)`
  );

  for (const cat of DEFAULT_CATEGORIES) {
    insertCat.run(userId, cat.name, cat.icon, cat.color, cat.isDefault ? 1 : 0, nowIso);
  }

  const catRows = db
    .prepare('SELECT id, name FROM categories WHERE user_id = ?')
    .all(userId) as Array<{ id: number; name: string }>;
  const catMap = new Map(catRows.map((c) => [c.name, c.id]));

  const now = new Date();
  const currentMonth = formatMonth(now);
  const prevMonth = formatMonth(new Date(now.getFullYear(), now.getMonth() - 1, 1));

  // Monthly budgets
  const upsertBudget = db.prepare(
    `INSERT OR REPLACE INTO monthly_budgets (user_id, month, limit_amount, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?)`
  );
  upsertBudget.run(userId, currentMonth, 25000, nowIso, nowIso);
  upsertBudget.run(userId, prevMonth, 24000, nowIso, nowIso);

  // Category budgets for current month
  const catBudgets: Array<[string, number]> = [
    ['Food & Dining', 6500],
    ['Shopping', 5000],
    ['Transportation', 3000],
    ['Entertainment', 2000],
    ['Education', 3500],
    ['Bills & Utilities', 4000],
    ['Healthcare', 2000],
  ];
  const insertCatBudget = db.prepare(
    `INSERT OR REPLACE INTO category_budgets (user_id, category_id, month, limit_amount, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?)`
  );
  for (const [name, limit] of catBudgets) {
    const cid = catMap.get(name);
    if (cid) {
      insertCatBudget.run(userId, cid, currentMonth, limit, nowIso, nowIso);
    }
  }

  const todayDay = now.getDate();
  const safeDay = (offsetFromToday: number) => Math.max(1, todayDay - offsetFromToday);

  const demoTransactions: Array<{
    title: string;
    amount: number;
    date: string;
    category: string;
    paymentMethod: string;
    type: 'income' | 'expense';
    sourceApp: string;
    notes: string;
  }> = [
    // Current month income
    {
      title: 'Internship Stipend - TechNova',
      amount: 35000,
      date: shiftMonthDate(now, 0, 1),
      category: 'Others',
      paymentMethod: 'Bank Transfer',
      type: 'income',
      sourceApp: 'Bank SMS',
      notes: 'Monthly BTech internship stipend',
    },
    {
      title: 'Freelance React Project',
      amount: 12000,
      date: shiftMonthDate(now, 0, Math.min(todayDay, 4)),
      category: 'Others',
      paymentMethod: 'UPI',
      type: 'income',
      sourceApp: 'Google Pay',
      notes: 'UI component consulting',
    },
    // Current month expenses
    {
      title: 'Swiggy Instamart',
      amount: 1250,
      date: shiftMonthDate(now, 0, safeDay(0)),
      category: 'Food & Dining',
      paymentMethod: 'UPI',
      type: 'expense',
      sourceApp: 'PhonePe',
      notes: 'Weekly groceries & snacks',
    },
    {
      title: 'Uber India',
      amount: 340,
      date: shiftMonthDate(now, 0, safeDay(1)),
      category: 'Transportation',
      paymentMethod: 'Wallet',
      type: 'expense',
      sourceApp: 'Paytm',
      notes: 'Cab to campus',
    },
    {
      title: 'Airtel Fiber Broadband',
      amount: 1179,
      date: shiftMonthDate(now, 0, safeDay(2)),
      category: 'Bills & Utilities',
      paymentMethod: 'UPI',
      type: 'expense',
      sourceApp: 'Google Pay',
      notes: 'Monthly internet bill',
    },
    {
      title: 'Amazon India',
      amount: 2899,
      date: shiftMonthDate(now, 0, safeDay(2)),
      category: 'Shopping',
      paymentMethod: 'Credit Card',
      type: 'expense',
      sourceApp: 'ICICI Bank',
      notes: 'USB-C hub & desk accessories',
    },
    {
      title: 'Coursera Plus Subscription',
      amount: 1650,
      date: shiftMonthDate(now, 0, safeDay(3)),
      category: 'Education',
      paymentMethod: 'Debit Card',
      type: 'expense',
      sourceApp: 'HDFC Bank',
      notes: 'AI & System Design coursework',
    },
    {
      title: 'Zomato Order',
      amount: 680,
      date: shiftMonthDate(now, 0, safeDay(3)),
      category: 'Food & Dining',
      paymentMethod: 'UPI',
      type: 'expense',
      sourceApp: 'Google Pay',
      notes: 'Dinner with project teammates',
    },
    {
      title: 'Apollo Pharmacy',
      amount: 540,
      date: shiftMonthDate(now, 0, safeDay(4)),
      category: 'Healthcare',
      paymentMethod: 'UPI',
      type: 'expense',
      sourceApp: 'PhonePe',
      notes: 'Vitamins and cold relief',
    },
    {
      title: 'BookMyShow PVR',
      amount: 760,
      date: shiftMonthDate(now, 0, safeDay(4)),
      category: 'Entertainment',
      paymentMethod: 'UPI',
      type: 'expense',
      sourceApp: 'Paytm',
      notes: 'Weekend movie tickets',
    },
    {
      title: 'Blue Tokai Coffee',
      amount: 390,
      date: shiftMonthDate(now, 0, Math.max(1, Math.min(todayDay, 2))),
      category: 'Food & Dining',
      paymentMethod: 'UPI',
      type: 'expense',
      sourceApp: 'Google Pay',
      notes: 'Study session coffee',
    },
    // Previous months for Income vs Expense & MoM comparison
    {
      title: 'Internship Stipend - TechNova',
      amount: 35000,
      date: shiftMonthDate(now, -1, 1),
      category: 'Others',
      paymentMethod: 'Bank Transfer',
      type: 'income',
      sourceApp: 'Bank SMS',
      notes: 'Monthly stipend',
    },
    {
      title: 'Hostel Electricity & Mess',
      amount: 4200,
      date: shiftMonthDate(now, -1, 5),
      category: 'Bills & Utilities',
      paymentMethod: 'UPI',
      type: 'expense',
      sourceApp: 'PhonePe',
      notes: 'Monthly utility charges',
    },
    {
      title: 'Flipkart Electronics',
      amount: 4599,
      date: shiftMonthDate(now, -1, 11),
      category: 'Shopping',
      paymentMethod: 'Credit Card',
      type: 'expense',
      sourceApp: 'HDFC Bank',
      notes: 'Wireless keyboard',
    },
    {
      title: 'Zomato & Campus Canteen',
      amount: 3850,
      date: shiftMonthDate(now, -1, 17),
      category: 'Food & Dining',
      paymentMethod: 'UPI',
      type: 'expense',
      sourceApp: 'Google Pay',
      notes: 'Monthly food expenses',
    },
    {
      title: 'Metro Card Recharge',
      amount: 1200,
      date: shiftMonthDate(now, -1, 20),
      category: 'Transportation',
      paymentMethod: 'UPI',
      type: 'expense',
      sourceApp: 'Paytm',
      notes: 'Daily commute pass',
    },
    {
      title: 'Stipend - TechNova',
      amount: 32000,
      date: shiftMonthDate(now, -2, 1),
      category: 'Others',
      paymentMethod: 'Bank Transfer',
      type: 'income',
      sourceApp: 'Bank SMS',
      notes: 'Monthly stipend',
    },
    {
      title: 'Living & Food Expenses',
      amount: 15800,
      date: shiftMonthDate(now, -2, 14),
      category: 'Food & Dining',
      paymentMethod: 'UPI',
      type: 'expense',
      sourceApp: 'Google Pay',
      notes: 'Consolidated monthly living costs',
    },
    {
      title: 'Stipend - TechNova',
      amount: 32000,
      date: shiftMonthDate(now, -3, 1),
      category: 'Others',
      paymentMethod: 'Bank Transfer',
      type: 'income',
      sourceApp: 'Bank SMS',
      notes: 'Monthly stipend',
    },
    {
      title: 'Semester Books & Utilities',
      amount: 14200,
      date: shiftMonthDate(now, -3, 12),
      category: 'Education',
      paymentMethod: 'Debit Card',
      type: 'expense',
      sourceApp: 'SBI Bank',
      notes: 'Textbooks and lab manuals',
    },
  ];

  const insertTx = db.prepare(
    `INSERT INTO transactions (
      user_id, category_id, title, amount, date, payment_method, type, source_app, notes, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );

  for (const tx of demoTransactions) {
    const cid = catMap.get(tx.category) ?? catMap.get('Others') ?? null;
    insertTx.run(
      userId,
      cid,
      tx.title,
      tx.amount,
      tx.date,
      tx.paymentMethod,
      tx.type,
      tx.sourceApp,
      tx.notes,
      nowIso,
      nowIso
    );
  }
}

export function mapUserRow(row: Record<string, unknown>): UserProfile {
  let enabledSources: string[] = ['Google Pay', 'PhonePe', 'Paytm', 'Bank SMS'];
  try {
    enabledSources = JSON.parse(String(row.enabled_sources || '[]'));
  } catch {
    enabledSources = ['Google Pay', 'PhonePe', 'Paytm', 'Bank SMS'];
  }
  return {
    id: Number(row.id),
    name: String(row.name),
    email: String(row.email),
    currency: String(row.currency) as UserProfile['currency'],
    monthlyIncomeGoal: Number(row.monthly_income_goal),
    notificationAutoDetect: Boolean(row.notification_auto_detect),
    duplicateProtection: Boolean(row.duplicate_protection),
    enabledSources,
    budgetWarningPct: Number(row.budget_warning_pct),
    budgetHighPct: Number(row.budget_high_pct),
    privacyLocalOnly: Boolean(row.privacy_local_only),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

export function mapCategoryRow(row: Record<string, unknown>): Category {
  return {
    id: Number(row.id),
    userId: Number(row.user_id),
    name: String(row.name),
    icon: String(row.icon),
    color: String(row.color),
    isDefault: Boolean(row.is_default),
    createdAt: String(row.created_at),
  };
}
