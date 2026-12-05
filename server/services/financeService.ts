import type { DatabaseSync } from 'node:sqlite';
import {
  DEFAULT_CATEGORIES,
  mapCategoryRow,
  mapUserRow,
  seedUserDefaultsAndDemo,
} from '../db.js';
import {
  computeNotificationFingerprint,
  parsePaymentNotification,
} from '../parser/notificationParser.js';
import type {
  AnalyticsSummary,
  Category,
  CategoryBudgetItem,
  DashboardSummary,
  NotificationRecord,
  ParsedNotification,
  Transaction,
  TransactionType,
  UserProfile,
} from '../types.js';

function getCurrentMonthString(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

function getPreviousMonthString(month: string): string {
  const [yStr, mStr] = month.split('-');
  const d = new Date(Number(yStr), Number(mStr) - 2, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function getMonthLabel(month: string): string {
  const [yStr, mStr] = month.split('-');
  const d = new Date(Number(yStr), Number(mStr) - 1, 1);
  return d.toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
}

function computeAlertLevel(
  percentage: number,
  warningPct = 70,
  highPct = 90
): 'ok' | 'warning' | 'high' | 'exceeded' {
  if (percentage >= 100) return 'exceeded';
  if (percentage >= highPct) return 'high';
  if (percentage >= warningPct) return 'warning';
  return 'ok';
}

export class FinanceService {
  constructor(private readonly db: DatabaseSync) {}

  getPrimaryUser(): UserProfile {
    const row = this.db.prepare('SELECT * FROM users ORDER BY id ASC LIMIT 1').get() as
      | Record<string, unknown>
      | undefined;
    if (!row) {
      throw new Error('No user record found in database.');
    }
    return mapUserRow(row);
  }

  updateUser(payload: Partial<UserProfile>): UserProfile {
    const current = this.getPrimaryUser();
    const nowIso = new Date().toISOString();

    const name = payload.name !== undefined ? payload.name.trim() : current.name;
    const email = payload.email !== undefined ? payload.email.trim() : current.email;
    if (!name) throw new Error('Name cannot be empty.');
    if (!email || !email.includes('@')) throw new Error('Valid email is required.');

    const currency = payload.currency ?? current.currency;
    const monthlyIncomeGoal =
      payload.monthlyIncomeGoal !== undefined
        ? Number(payload.monthlyIncomeGoal)
        : current.monthlyIncomeGoal;
    if (!Number.isFinite(monthlyIncomeGoal) || monthlyIncomeGoal < 0) {
      throw new Error('Monthly income goal must be zero or positive.');
    }

    const notificationAutoDetect =
      payload.notificationAutoDetect ?? current.notificationAutoDetect;
    const duplicateProtection =
      payload.duplicateProtection ?? current.duplicateProtection;
    const enabledSources = payload.enabledSources ?? current.enabledSources;
    const budgetWarningPct =
      payload.budgetWarningPct !== undefined
        ? Math.min(95, Math.max(10, Number(payload.budgetWarningPct)))
        : current.budgetWarningPct;
    const budgetHighPct =
      payload.budgetHighPct !== undefined
        ? Math.min(100, Math.max(budgetWarningPct + 1, Number(payload.budgetHighPct)))
        : Math.max(budgetWarningPct + 1, current.budgetHighPct);
    const privacyLocalOnly = payload.privacyLocalOnly ?? current.privacyLocalOnly;

    this.db
      .prepare(
        `UPDATE users SET
          name = ?, email = ?, currency = ?, monthly_income_goal = ?,
          notification_auto_detect = ?, duplicate_protection = ?, enabled_sources = ?,
          budget_warning_pct = ?, budget_high_pct = ?, privacy_local_only = ?,
          updated_at = ?
        WHERE id = ?`
      )
      .run(
        name,
        email,
        currency,
        monthlyIncomeGoal,
        notificationAutoDetect ? 1 : 0,
        duplicateProtection ? 1 : 0,
        JSON.stringify(enabledSources),
        budgetWarningPct,
        budgetHighPct,
        privacyLocalOnly ? 1 : 0,
        nowIso,
        current.id
      );

    return this.getPrimaryUser();
  }

  listCategories(): Category[] {
    const user = this.getPrimaryUser();
    const rows = this.db
      .prepare(
        `SELECT * FROM categories
         WHERE user_id = ?
         ORDER BY is_default DESC, name ASC`
      )
      .all(user.id) as Array<Record<string, unknown>>;
    return rows.map(mapCategoryRow);
  }

  createCategory(input: {
    name: string;
    icon?: string;
    color?: string;
    budgetLimit?: number;
    month?: string;
  }): Category {
    const user = this.getPrimaryUser();
    const name = input.name?.trim();
    if (!name || name.length < 2) {
      throw new Error('Category name must be at least 2 characters.');
    }
    const existing = this.db
      .prepare('SELECT id FROM categories WHERE user_id = ? AND LOWER(name) = LOWER(?)')
      .get(user.id, name);
    if (existing) {
      throw new Error(`Category "${name}" already exists.`);
    }

    const nowIso = new Date().toISOString();
    const res = this.db
      .prepare(
        `INSERT INTO categories (user_id, name, icon, color, is_default, created_at)
         VALUES (?, ?, ?, ?, 0, ?)`
      )
      .run(user.id, name, input.icon || 'Tag', input.color || '#4338ca', nowIso);

    const newId = Number(res.lastInsertRowid);
    if (input.budgetLimit !== undefined && Number(input.budgetLimit) > 0) {
      const targetMonth = input.month || getCurrentMonthString();
      this.setCategoryBudget(newId, targetMonth, Number(input.budgetLimit));
    }

    const row = this.db
      .prepare('SELECT * FROM categories WHERE id = ?')
      .get(newId) as Record<string, unknown>;
    return mapCategoryRow(row);
  }

  updateCategory(
    id: number,
    input: { name?: string; icon?: string; color?: string }
  ): Category {
    const user = this.getPrimaryUser();
    const existing = this.db
      .prepare('SELECT * FROM categories WHERE id = ? AND user_id = ?')
      .get(id, user.id) as Record<string, unknown> | undefined;
    if (!existing) {
      throw new Error('Category not found.');
    }

    const current = mapCategoryRow(existing);
    const nextName = input.name !== undefined ? input.name.trim() : current.name;
    if (!nextName || nextName.length < 2) {
      throw new Error('Category name must be at least 2 characters.');
    }

    if (nextName.toLowerCase() !== current.name.toLowerCase()) {
      const dup = this.db
        .prepare(
          'SELECT id FROM categories WHERE user_id = ? AND LOWER(name) = LOWER(?) AND id != ?'
        )
        .get(user.id, nextName, id);
      if (dup) throw new Error(`Category "${nextName}" already exists.`);
    }

    this.db
      .prepare('UPDATE categories SET name = ?, icon = ?, color = ? WHERE id = ? AND user_id = ?')
      .run(
        nextName,
        input.icon ?? current.icon,
        input.color ?? current.color,
        id,
        user.id
      );

    const updated = this.db
      .prepare('SELECT * FROM categories WHERE id = ?')
      .get(id) as Record<string, unknown>;
    return mapCategoryRow(updated);
  }

  deleteCategory(id: number): void {
    const user = this.getPrimaryUser();
    const row = this.db
      .prepare('SELECT * FROM categories WHERE id = ? AND user_id = ?')
      .get(id, user.id) as Record<string, unknown> | undefined;
    if (!row) throw new Error('Category not found.');
    if (Boolean(row.is_default)) {
      throw new Error('Default categories cannot be deleted.');
    }

    const others = this.db
      .prepare("SELECT id FROM categories WHERE user_id = ? AND name = 'Others' LIMIT 1")
      .get(user.id) as { id: number } | undefined;

    if (others) {
      this.db
        .prepare('UPDATE transactions SET category_id = ? WHERE category_id = ? AND user_id = ?')
        .run(others.id, id, user.id);
    }

    this.db.prepare('DELETE FROM categories WHERE id = ? AND user_id = ?').run(id, user.id);
  }

  private mapTransactionRow(row: Record<string, unknown>): Transaction {
    return {
      id: Number(row.id),
      userId: Number(row.user_id),
      categoryId: row.category_id !== null ? Number(row.category_id) : null,
      categoryName: row.category_name ? String(row.category_name) : 'Others',
      categoryColor: row.category_color ? String(row.category_color) : '#64748B',
      categoryIcon: row.category_icon ? String(row.category_icon) : 'MoreHorizontal',
      title: String(row.title),
      amount: Number(row.amount),
      date: String(row.date),
      paymentMethod: String(row.payment_method),
      type: String(row.type) as TransactionType,
      sourceApp: String(row.source_app || 'Manual'),
      notes: String(row.notes || ''),
      createdAt: String(row.created_at),
      updatedAt: String(row.updated_at),
    };
  }

  listTransactions(filters?: {
    search?: string;
    month?: string;
    startDate?: string;
    endDate?: string;
    categoryId?: number;
    paymentMethod?: string;
    type?: TransactionType;
  }): Transaction[] {
    const user = this.getPrimaryUser();
    const conditions: string[] = ['t.user_id = ?'];
    const params: Array<string | number> = [user.id];

    if (filters?.search?.trim()) {
      conditions.push('(LOWER(t.title) LIKE ? OR LOWER(t.notes) LIKE ? OR LOWER(COALESCE(c.name, \'\')) LIKE ?)');
      const term = `%${filters.search.trim().toLowerCase()}%`;
      params.push(term, term, term);
    }
    if (filters?.month) {
      conditions.push("strftime('%Y-%m', t.date) = ?");
      params.push(filters.month);
    }
    if (filters?.startDate) {
      conditions.push('t.date >= ?');
      params.push(filters.startDate);
    }
    if (filters?.endDate) {
      conditions.push('t.date <= ?');
      params.push(filters.endDate);
    }
    if (filters?.categoryId) {
      conditions.push('t.category_id = ?');
      params.push(filters.categoryId);
    }
    if (filters?.paymentMethod && filters.paymentMethod !== 'ALL') {
      conditions.push('t.payment_method = ?');
      params.push(filters.paymentMethod);
    }
    if (filters?.type) {
      conditions.push('t.type = ?');
      params.push(filters.type);
    }

    const sql = `
      SELECT t.*, c.name AS category_name, c.color AS category_color, c.icon AS category_icon
      FROM transactions t
      LEFT JOIN categories c ON t.category_id = c.id
      WHERE ${conditions.join(' AND ')}
      ORDER BY t.date DESC, t.id DESC
    `;

    const rows = this.db.prepare(sql).all(...params) as Array<Record<string, unknown>>;
    return rows.map((r) => this.mapTransactionRow(r));
  }

  getTransactionById(id: number): Transaction {
    const user = this.getPrimaryUser();
    const row = this.db
      .prepare(
        `SELECT t.*, c.name AS category_name, c.color AS category_color, c.icon AS category_icon
         FROM transactions t
         LEFT JOIN categories c ON t.category_id = c.id
         WHERE t.id = ? AND t.user_id = ?`
      )
      .get(id, user.id) as Record<string, unknown> | undefined;

    if (!row) throw new Error('Transaction not found.');
    return this.mapTransactionRow(row);
  }

  private resolveCategoryId(userId: number, categoryId?: number | null, categoryName?: string): number | null {
    if (categoryId) {
      const exists = this.db
        .prepare('SELECT id FROM categories WHERE id = ? AND user_id = ?')
        .get(categoryId, userId) as { id: number } | undefined;
      if (exists) return exists.id;
    }
    if (categoryName) {
      const byName = this.db
        .prepare('SELECT id FROM categories WHERE LOWER(name) = LOWER(?) AND user_id = ?')
        .get(categoryName, userId) as { id: number } | undefined;
      if (byName) return byName.id;
    }
    const others = this.db
      .prepare("SELECT id FROM categories WHERE user_id = ? AND name = 'Others' LIMIT 1")
      .get(userId) as { id: number } | undefined;
    return others?.id ?? null;
  }

  createTransaction(input: {
    title: string;
    amount: number;
    date: string;
    categoryId?: number | null;
    categoryName?: string;
    paymentMethod: string;
    type: TransactionType;
    sourceApp?: string;
    notes?: string;
  }): Transaction {
    const user = this.getPrimaryUser();
    const title = input.title?.trim();
    const amount = Number(input.amount);
    if (!title) throw new Error('Merchant / title is required.');
    if (!Number.isFinite(amount) || amount <= 0) {
      throw new Error('Amount must be greater than zero.');
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date)) {
      throw new Error('Date must be in YYYY-MM-DD format.');
    }
    if (!['income', 'expense'].includes(input.type)) {
      throw new Error('Transaction type must be income or expense.');
    }

    const categoryId = this.resolveCategoryId(user.id, input.categoryId, input.categoryName);
    const nowIso = new Date().toISOString();

    const res = this.db
      .prepare(
        `INSERT INTO transactions (
          user_id, category_id, title, amount, date, payment_method, type, source_app, notes, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        user.id,
        categoryId,
        title,
        Math.round(amount * 100) / 100,
        input.date,
        input.paymentMethod || 'UPI',
        input.type,
        input.sourceApp || 'Manual',
        input.notes || '',
        nowIso,
        nowIso
      );

    return this.getTransactionById(Number(res.lastInsertRowid));
  }

  updateTransaction(
    id: number,
    input: {
      title?: string;
      amount?: number;
      date?: string;
      categoryId?: number | null;
      paymentMethod?: string;
      type?: TransactionType;
      notes?: string;
    }
  ): Transaction {
    const existing = this.getTransactionById(id);
    const title = input.title !== undefined ? input.title.trim() : existing.title;
    const amount = input.amount !== undefined ? Number(input.amount) : existing.amount;
    const date = input.date ?? existing.date;
    const type = input.type ?? existing.type;

    if (!title) throw new Error('Merchant / title cannot be empty.');
    if (!Number.isFinite(amount) || amount <= 0) {
      throw new Error('Amount must be greater than zero.');
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      throw new Error('Date must be in YYYY-MM-DD format.');
    }

    const categoryId =
      input.categoryId !== undefined
        ? this.resolveCategoryId(existing.userId, input.categoryId)
        : existing.categoryId;

    this.db
      .prepare(
        `UPDATE transactions SET
          title = ?, amount = ?, date = ?, category_id = ?,
          payment_method = ?, type = ?, notes = ?, updated_at = ?
        WHERE id = ? AND user_id = ?`
      )
      .run(
        title,
        Math.round(amount * 100) / 100,
        date,
        categoryId,
        input.paymentMethod ?? existing.paymentMethod,
        type,
        input.notes !== undefined ? input.notes : existing.notes,
        new Date().toISOString(),
        id,
        existing.userId
      );

    return this.getTransactionById(id);
  }

  deleteTransaction(id: number): void {
    const existing = this.getTransactionById(id);
    this.db
      .prepare('DELETE FROM transactions WHERE id = ? AND user_id = ?')
      .run(existing.id, existing.userId);
  }

  getMonthlyBudgetLimit(month: string): number {
    const user = this.getPrimaryUser();
    const row = this.db
      .prepare(
        'SELECT limit_amount FROM monthly_budgets WHERE user_id = ? AND month = ?'
      )
      .get(user.id, month) as { limit_amount: number } | undefined;
    if (row) return Number(row.limit_amount);

    const latest = this.db
      .prepare(
        'SELECT limit_amount FROM monthly_budgets WHERE user_id = ? ORDER BY month DESC LIMIT 1'
      )
      .get(user.id) as { limit_amount: number } | undefined;
    return latest ? Number(latest.limit_amount) : 25000;
  }

  setMonthlyBudgetLimit(month: string, limitAmount: number): { month: string; limitAmount: number } {
    const user = this.getPrimaryUser();
    const amount = Number(limitAmount);
    if (!Number.isFinite(amount) || amount < 0) {
      throw new Error('Monthly budget limit must be zero or positive.');
    }
    const nowIso = new Date().toISOString();
    this.db
      .prepare(
        `INSERT INTO monthly_budgets (user_id, month, limit_amount, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?)
         ON CONFLICT(user_id, month) DO UPDATE SET limit_amount = excluded.limit_amount, updated_at = excluded.updated_at`
      )
      .run(user.id, month, Math.round(amount * 100) / 100, nowIso, nowIso);

    return { month, limitAmount: Math.round(amount * 100) / 100 };
  }

  getCategoryBudgets(month: string): CategoryBudgetItem[] {
    const user = this.getPrimaryUser();
    const categories = this.listCategories();
    const budgetRows = this.db
      .prepare(
        'SELECT id, category_id, limit_amount FROM category_budgets WHERE user_id = ? AND month = ?'
      )
      .all(user.id, month) as Array<{ id: number; category_id: number; limit_amount: number }>;
    const budgetMap = new Map(budgetRows.map((b) => [b.category_id, b]));

    const spentRows = this.db
      .prepare(
        `SELECT category_id, COALESCE(SUM(amount), 0) AS total
         FROM transactions
         WHERE user_id = ? AND type = 'expense' AND strftime('%Y-%m', date) = ?
         GROUP BY category_id`
      )
      .all(user.id, month) as Array<{ category_id: number | null; total: number }>;
    const spentMap = new Map(spentRows.map((s) => [s.category_id, Number(s.total)]));

    return categories.map((cat) => {
      const b = budgetMap.get(cat.id);
      const limitAmount = b ? Number(b.limit_amount) : 0;
      const spentAmount = Math.round((spentMap.get(cat.id) ?? 0) * 100) / 100;
      const remainingAmount = Math.round((limitAmount - spentAmount) * 100) / 100;
      const percentage =
        limitAmount > 0 ? Math.round((spentAmount / limitAmount) * 1000) / 10 : 0;

      return {
        id: b ? b.id : null,
        categoryId: cat.id,
        categoryName: cat.name,
        categoryColor: cat.color,
        categoryIcon: cat.icon,
        month,
        limitAmount,
        spentAmount,
        remainingAmount,
        percentage,
        alertLevel:
          limitAmount > 0
            ? computeAlertLevel(percentage, user.budgetWarningPct, user.budgetHighPct)
            : 'ok',
      };
    });
  }

  setCategoryBudget(
    categoryId: number,
    month: string,
    limitAmount: number
  ): CategoryBudgetItem[] {
    const user = this.getPrimaryUser();
    const amount = Number(limitAmount);
    if (!Number.isFinite(amount) || amount < 0) {
      throw new Error('Category budget limit must be zero or positive.');
    }
    const cat = this.db
      .prepare('SELECT id FROM categories WHERE id = ? AND user_id = ?')
      .get(categoryId, user.id);
    if (!cat) throw new Error('Category not found.');

    const nowIso = new Date().toISOString();
    this.db
      .prepare(
        `INSERT INTO category_budgets (user_id, category_id, month, limit_amount, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?)
         ON CONFLICT(user_id, category_id, month) DO UPDATE SET limit_amount = excluded.limit_amount, updated_at = excluded.updated_at`
      )
      .run(user.id, categoryId, month, Math.round(amount * 100) / 100, nowIso, nowIso);

    return this.getCategoryBudgets(month);
  }

  detectNotification(input: {
    rawText: string;
    sourceApp?: string;
    fallbackDate?: string;
    queueAsPending?: boolean;
  }): {
    parsed: ParsedNotification;
    isDuplicate: boolean;
    duplicateReason?: string;
    pendingId?: number;
  } {
    const user = this.getPrimaryUser();
    const parsed = parsePaymentNotification(input.rawText, {
      sourceApp: input.sourceApp,
      fallbackDate: input.fallbackDate,
    });

    let isDuplicate = false;
    let duplicateReason: string | undefined;

    if (user.duplicateProtection) {
      const existingRecord = this.db
        .prepare(
          `SELECT id, status, created_at FROM notification_records
           WHERE user_id = ? AND fingerprint = ? AND status = 'confirmed'
           ORDER BY id DESC LIMIT 1`
        )
        .get(user.id, parsed.fingerprint) as
        | { id: number; status: string; created_at: string }
        | undefined;

      if (existingRecord) {
        isDuplicate = true;
        duplicateReason = `This exact payment notification was already confirmed earlier (Record #${existingRecord.id}).`;
      } else {
        const sameTx = this.db
          .prepare(
            `SELECT id FROM transactions
             WHERE user_id = ? AND LOWER(title) = LOWER(?) AND amount = ? AND date = ? AND type = ?
             LIMIT 1`
          )
          .get(user.id, parsed.merchant, parsed.amount, parsed.date, parsed.type) as
          | { id: number }
          | undefined;

        if (sameTx) {
          isDuplicate = true;
          duplicateReason = `A matching transaction for ${parsed.merchant} (${parsed.amount}) on ${parsed.date} already exists (Transaction #${sameTx.id}).`;
        }
      }
    }

    let pendingId: number | undefined;
    if (input.queueAsPending) {
      const existingPending = this.db
        .prepare(
          `SELECT id FROM notification_records
           WHERE user_id = ? AND fingerprint = ? AND status = 'pending'
           ORDER BY id DESC LIMIT 1`
        )
        .get(user.id, parsed.fingerprint) as { id: number } | undefined;

      if (existingPending) {
        pendingId = existingPending.id;
      } else {
        const rec = this.recordNotificationEntry(user.id, {
          rawText: parsed.rawText,
          fingerprint: parsed.fingerprint,
          sourceApp: parsed.sourceApp,
          parsedAmount: parsed.amount,
          parsedMerchant: parsed.merchant,
          parsedDate: parsed.date,
          parsedPaymentMethod: parsed.paymentMethod,
          parsedType: parsed.type,
          suggestedCategory: parsed.suggestedCategory,
          status: 'pending',
          transactionId: null,
        });
        pendingId = rec.id;
      }
    }

    return { parsed, isDuplicate, duplicateReason, pendingId };
  }

  listPendingNotifications(): NotificationRecord[] {
    const user = this.getPrimaryUser();
    const rows = this.db
      .prepare(
        `SELECT * FROM notification_records
         WHERE user_id = ? AND status = 'pending'
         ORDER BY id DESC LIMIT 20`
      )
      .all(user.id) as Array<Record<string, unknown>>;
    return rows.map((r) => this.mapNotificationRow(r));
  }

  confirmNotification(input: {
    rawText: string;
    sourceApp?: string;
    amount: number;
    merchant: string;
    date: string;
    paymentMethod: string;
    type: TransactionType;
    categoryId?: number | null;
    categoryName?: string;
    allowDuplicate?: boolean;
    pendingId?: number;
  }): { transaction: Transaction; notification: NotificationRecord } {
    const user = this.getPrimaryUser();
    const parsed = parsePaymentNotification(input.rawText, {
      sourceApp: input.sourceApp,
      fallbackDate: input.date,
    });
    const fingerprint = computeNotificationFingerprint(input.rawText, input.date || parsed.date);

    if (user.duplicateProtection && !input.allowDuplicate) {
      const existing = this.db
        .prepare(
          `SELECT id FROM notification_records
           WHERE user_id = ? AND fingerprint = ? AND status = 'confirmed' LIMIT 1`
        )
        .get(user.id, fingerprint) as { id: number } | undefined;

      if (existing) {
        this.recordNotificationEntry(user.id, {
          rawText: input.rawText,
          fingerprint,
          sourceApp: input.sourceApp || parsed.sourceApp,
          parsedAmount: input.amount,
          parsedMerchant: input.merchant,
          parsedDate: input.date,
          parsedPaymentMethod: input.paymentMethod,
          parsedType: input.type,
          suggestedCategory: input.categoryName || parsed.suggestedCategory,
          status: 'duplicate_blocked',
          transactionId: null,
        });
        throw new Error(
          'Duplicate notification blocked to prevent a double entry. Enable override if this is a separate payment.'
        );
      }
    }

    const transaction = this.createTransaction({
      title: input.merchant || parsed.merchant,
      amount: input.amount || parsed.amount,
      date: input.date || parsed.date,
      categoryId: input.categoryId,
      categoryName: input.categoryName || parsed.suggestedCategory,
      paymentMethod: input.paymentMethod || parsed.paymentMethod,
      type: input.type || parsed.type,
      sourceApp: input.sourceApp || parsed.sourceApp,
      notes: `Auto-detected from ${input.sourceApp || parsed.sourceApp}`,
    });

    if (input.pendingId) {
      this.db
        .prepare(
          `UPDATE notification_records
           SET status = 'confirmed', suggested_category = ?, transaction_id = ?
           WHERE id = ? AND user_id = ?`
        )
        .run(transaction.categoryName, transaction.id, input.pendingId, user.id);
      const updated = this.db
        .prepare('SELECT * FROM notification_records WHERE id = ?')
        .get(input.pendingId) as Record<string, unknown> | undefined;
      if (updated) {
        return { transaction, notification: this.mapNotificationRow(updated) };
      }
    }

    const notification = this.recordNotificationEntry(user.id, {
      rawText: input.rawText,
      fingerprint,
      sourceApp: input.sourceApp || parsed.sourceApp,
      parsedAmount: transaction.amount,
      parsedMerchant: transaction.title,
      parsedDate: transaction.date,
      parsedPaymentMethod: transaction.paymentMethod,
      parsedType: transaction.type,
      suggestedCategory: transaction.categoryName,
      status: 'confirmed',
      transactionId: transaction.id,
    });

    return { transaction, notification };
  }

  ignoreNotification(input: {
    rawText: string;
    sourceApp?: string;
    parsedAmount?: number;
    parsedMerchant?: string;
    parsedDate?: string;
    parsedPaymentMethod?: string;
    parsedType?: TransactionType;
    suggestedCategory?: string;
    pendingId?: number;
  }): NotificationRecord {
    const user = this.getPrimaryUser();
    if (input.pendingId) {
      this.db
        .prepare(
          `UPDATE notification_records SET status = 'ignored' WHERE id = ? AND user_id = ?`
        )
        .run(input.pendingId, user.id);
      const updated = this.db
        .prepare('SELECT * FROM notification_records WHERE id = ?')
        .get(input.pendingId) as Record<string, unknown> | undefined;
      if (updated) return this.mapNotificationRow(updated);
    }

    let parsed: ParsedNotification | null = null;
    try {
      parsed = parsePaymentNotification(input.rawText, {
        sourceApp: input.sourceApp,
        fallbackDate: input.parsedDate,
      });
    } catch {
      parsed = null;
    }

    const date = input.parsedDate || parsed?.date || new Date().toISOString().slice(0, 10);
    const fingerprint = computeNotificationFingerprint(input.rawText, date);

    return this.recordNotificationEntry(user.id, {
      rawText: input.rawText,
      fingerprint,
      sourceApp: input.sourceApp || parsed?.sourceApp || 'Payment App',
      parsedAmount: input.parsedAmount ?? parsed?.amount ?? 0,
      parsedMerchant: input.parsedMerchant || parsed?.merchant || 'Unknown',
      parsedDate: date,
      parsedPaymentMethod: input.parsedPaymentMethod || parsed?.paymentMethod || 'UPI',
      parsedType: input.parsedType || parsed?.type || 'expense',
      suggestedCategory: input.suggestedCategory || parsed?.suggestedCategory || 'Others',
      status: 'ignored',
      transactionId: null,
    });
  }

  private recordNotificationEntry(
    userId: number,
    entry: Omit<NotificationRecord, 'id' | 'userId' | 'createdAt'>
  ): NotificationRecord {
    const nowIso = new Date().toISOString();
    const res = this.db
      .prepare(
        `INSERT INTO notification_records (
          user_id, raw_text, fingerprint, source_app, parsed_amount, parsed_merchant,
          parsed_date, parsed_payment_method, parsed_type, suggested_category,
          status, transaction_id, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        userId,
        entry.rawText,
        entry.fingerprint,
        entry.sourceApp,
        entry.parsedAmount,
        entry.parsedMerchant,
        entry.parsedDate,
        entry.parsedPaymentMethod,
        entry.parsedType,
        entry.suggestedCategory,
        entry.status,
        entry.transactionId,
        nowIso
      );

    const row = this.db
      .prepare('SELECT * FROM notification_records WHERE id = ?')
      .get(Number(res.lastInsertRowid)) as Record<string, unknown>;
    return this.mapNotificationRow(row);
  }

  private mapNotificationRow(row: Record<string, unknown>): NotificationRecord {
    return {
      id: Number(row.id),
      userId: Number(row.user_id),
      rawText: String(row.raw_text),
      fingerprint: String(row.fingerprint),
      sourceApp: String(row.source_app),
      parsedAmount: Number(row.parsed_amount),
      parsedMerchant: String(row.parsed_merchant),
      parsedDate: String(row.parsed_date),
      parsedPaymentMethod: String(row.parsed_payment_method),
      parsedType: String(row.parsed_type) as TransactionType,
      suggestedCategory: String(row.suggested_category),
      status: String(row.status) as NotificationRecord['status'],
      transactionId: row.transaction_id !== null ? Number(row.transaction_id) : null,
      createdAt: String(row.created_at),
    };
  }

  listNotificationHistory(limit = 30): NotificationRecord[] {
    const user = this.getPrimaryUser();
    const rows = this.db
      .prepare(
        `SELECT * FROM notification_records
         WHERE user_id = ?
         ORDER BY id DESC LIMIT ?`
      )
      .all(user.id, limit) as Array<Record<string, unknown>>;
    return rows.map((r) => this.mapNotificationRow(r));
  }

  getDashboardSummary(month = getCurrentMonthString()): DashboardSummary {
    const user = this.getPrimaryUser();
    const totalBudget = this.getMonthlyBudgetLimit(month);
    const monthTxs = this.listTransactions({ month });

    const totalExpenses =
      Math.round(
        monthTxs
          .filter((t) => t.type === 'expense')
          .reduce((sum, t) => sum + t.amount, 0) * 100
      ) / 100;
    const totalIncome =
      Math.round(
        monthTxs
          .filter((t) => t.type === 'income')
          .reduce((sum, t) => sum + t.amount, 0) * 100
      ) / 100;

    const remainingBalance = Math.round((totalBudget - totalExpenses) * 100) / 100;
    const totalSavings = Math.round((totalIncome - totalExpenses) * 100) / 100;
    const budgetPercentage =
      totalBudget > 0 ? Math.round((totalExpenses / totalBudget) * 1000) / 10 : 0;
    const budgetAlertLevel =
      totalBudget > 0
        ? computeAlertLevel(budgetPercentage, user.budgetWarningPct, user.budgetHighPct)
        : 'ok';

    // Daily expenses for selected month
    const [yStr, mStr] = month.split('-');
    const daysInMonth = new Date(Number(yStr), Number(mStr), 0).getDate();
    const dailyMap = new Map<string, { expenses: number; income: number }>();
    for (let d = 1; d <= daysInMonth; d++) {
      const dateStr = `${month}-${String(d).padStart(2, '0')}`;
      dailyMap.set(dateStr, { expenses: 0, income: 0 });
    }
    for (const tx of monthTxs) {
      const entry = dailyMap.get(tx.date);
      if (entry) {
        if (tx.type === 'expense') entry.expenses += tx.amount;
        else entry.income += tx.amount;
      }
    }
    const dailyExpenses = Array.from(dailyMap.entries()).map(([date, val]) => ({
      day: date.slice(8),
      date,
      expenses: Math.round(val.expenses * 100) / 100,
      income: Math.round(val.income * 100) / 100,
    }));

    // Income vs Expense for trailing 6 months
    const incomeVsExpense: DashboardSummary['incomeVsExpense'] = [];
    for (let i = 5; i >= 0; i--) {
      const dt = new Date(Number(yStr), Number(mStr) - 1 - i, 1);
      const mKey = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
      const sums = this.db
        .prepare(
          `SELECT type, COALESCE(SUM(amount), 0) AS total
           FROM transactions
           WHERE user_id = ? AND strftime('%Y-%m', date) = ?
           GROUP BY type`
        )
        .all(user.id, mKey) as Array<{ type: TransactionType; total: number }>;
      const inc = sums.find((s) => s.type === 'income')?.total ?? 0;
      const exp = sums.find((s) => s.type === 'expense')?.total ?? 0;
      incomeVsExpense.push({
        month: mKey,
        label: getMonthLabel(mKey),
        income: Math.round(Number(inc) * 100) / 100,
        expense: Math.round(Number(exp) * 100) / 100,
      });
    }

    // Category breakdown
    const catAgg = new Map<
      string,
      { categoryId: number | null; name: string; color: string; icon: string; amount: number }
    >();
    for (const tx of monthTxs) {
      if (tx.type !== 'expense') continue;
      const key = tx.categoryName || 'Others';
      const existing = catAgg.get(key) || {
        categoryId: tx.categoryId,
        name: key,
        color: tx.categoryColor,
        icon: tx.categoryIcon,
        amount: 0,
      };
      existing.amount += tx.amount;
      catAgg.set(key, existing);
    }

    const categoryBreakdown = Array.from(catAgg.values())
      .sort((a, b) => b.amount - a.amount)
      .map((item) => ({
        ...item,
        amount: Math.round(item.amount * 100) / 100,
        percentage:
          totalExpenses > 0
            ? Math.round((item.amount / totalExpenses) * 1000) / 10
            : 0,
      }));

    return {
      month,
      totalBudget,
      totalExpenses,
      totalIncome,
      remainingBalance,
      totalSavings,
      budgetPercentage,
      budgetAlertLevel,
      dailyExpenses,
      incomeVsExpense,
      categoryBreakdown,
      recentTransactions: monthTxs.slice(0, 7),
      categoryBudgets: this.getCategoryBudgets(month),
    };
  }

  getAnalyticsSummary(month = getCurrentMonthString()): AnalyticsSummary {
    const user = this.getPrimaryUser();
    const previousMonth = getPreviousMonthString(month);
    const currentTxs = this.listTransactions({ month, type: 'expense' });
    const prevTxs = this.listTransactions({ month: previousMonth, type: 'expense' });

    const currentMonthTotal =
      Math.round(currentTxs.reduce((s, t) => s + t.amount, 0) * 100) / 100;
    const previousMonthTotal =
      Math.round(prevTxs.reduce((s, t) => s + t.amount, 0) * 100) / 100;

    const monthOverMonthDeltaPct =
      previousMonthTotal > 0
        ? Math.round(((currentMonthTotal - previousMonthTotal) / previousMonthTotal) * 1000) / 10
        : currentMonthTotal > 0
          ? 100
          : 0;

    // Weekly spending buckets within selected month (Week 1..Week 5)
    const weeklyTotals = [0, 0, 0, 0, 0];
    for (const tx of currentTxs) {
      const day = Number(tx.date.slice(8, 10));
      const weekIdx = Math.min(4, Math.floor((day - 1) / 7));
      weeklyTotals[weekIdx] += tx.amount;
    }
    const weeklySpending = [
      { label: 'Days 1–7', amount: Math.round(weeklyTotals[0] * 100) / 100 },
      { label: 'Days 8–14', amount: Math.round(weeklyTotals[1] * 100) / 100 },
      { label: 'Days 15–21', amount: Math.round(weeklyTotals[2] * 100) / 100 },
      { label: 'Days 22–28', amount: Math.round(weeklyTotals[3] * 100) / 100 },
      { label: 'Days 29+', amount: Math.round(weeklyTotals[4] * 100) / 100 },
    ];

    const dashboard = this.getDashboardSummary(month);
    const monthlySpending = dashboard.incomeVsExpense.map((m) => ({
      month: m.month,
      label: m.label,
      expenses: m.expense,
      income: m.income,
    }));

    const catCountMap = new Map<string, number>();
    for (const tx of currentTxs) {
      catCountMap.set(tx.categoryName, (catCountMap.get(tx.categoryName) ?? 0) + 1);
    }

    const categoryExpenses = dashboard.categoryBreakdown.map((c) => ({
      name: c.name,
      color: c.color,
      amount: c.amount,
      count: catCountMap.get(c.name) ?? 0,
      percentage: c.percentage,
    }));

    const highestSpendingCategory =
      categoryExpenses.length > 0
        ? {
            name: categoryExpenses[0].name,
            color: categoryExpenses[0].color,
            amount: categoryExpenses[0].amount,
            percentage: categoryExpenses[0].percentage,
          }
        : null;

    // Average daily spending based on elapsed days in selected month
    const now = new Date();
    const currentCalendarMonth = getCurrentMonthString();
    const [yStr, mStr] = month.split('-');
    const daysInMonth = new Date(Number(yStr), Number(mStr), 0).getDate();
    const elapsedDays =
      month === currentCalendarMonth ? Math.max(1, now.getDate()) : daysInMonth;
    const averageDailySpending =
      Math.round((currentMonthTotal / elapsedDays) * 100) / 100;

    // Payment method breakdown
    const methodMap = new Map<string, { amount: number; count: number }>();
    for (const tx of currentTxs) {
      const prev = methodMap.get(tx.paymentMethod) ?? { amount: 0, count: 0 };
      prev.amount += tx.amount;
      prev.count += 1;
      methodMap.set(tx.paymentMethod, prev);
    }
    const paymentMethodBreakdown = Array.from(methodMap.entries())
      .map(([method, data]) => ({
        method,
        amount: Math.round(data.amount * 100) / 100,
        count: data.count,
      }))
      .sort((a, b) => b.amount - a.amount);

    return {
      month,
      previousMonth,
      weeklySpending,
      monthlySpending,
      categoryExpenses,
      highestSpendingCategory,
      averageDailySpending,
      currentMonthTotal,
      previousMonthTotal,
      monthOverMonthDeltaPct,
      paymentMethodBreakdown,
    };
  }

  exportAllData(): Record<string, unknown> {
    const user = this.getPrimaryUser();
    return {
      exportedAt: new Date().toISOString(),
      user,
      categories: this.listCategories(),
      transactions: this.listTransactions(),
      notificationHistory: this.listNotificationHistory(200),
    };
  }

  clearTransactionsAndNotifications(): void {
    const user = this.getPrimaryUser();
    this.db.prepare('DELETE FROM notification_records WHERE user_id = ?').run(user.id);
    this.db.prepare('DELETE FROM transactions WHERE user_id = ?').run(user.id);
  }

  resetDemoData(): void {
    const user = this.getPrimaryUser();
    this.db.prepare('DELETE FROM notification_records WHERE user_id = ?').run(user.id);
    this.db.prepare('DELETE FROM transactions WHERE user_id = ?').run(user.id);
    this.db.prepare('DELETE FROM category_budgets WHERE user_id = ?').run(user.id);
    this.db.prepare('DELETE FROM monthly_budgets WHERE user_id = ?').run(user.id);
    this.db.prepare('DELETE FROM categories WHERE user_id = ?').run(user.id);
    seedUserDefaultsAndDemo(this.db, user.id);
  }
}
