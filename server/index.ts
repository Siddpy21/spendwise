import cors from 'cors';
import express, { type Request, type Response, type NextFunction } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getDb } from './db.js';
import { FinanceService } from './services/financeService.js';
import type { TransactionType } from './types.js';

export function createApp(service?: FinanceService) {
  const financeService = service ?? new FinanceService(getDb());
  const app = express();

  app.use(cors());
  app.use(express.json({ limit: '1mb' }));

  // Health check
  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'SpendWise API', timestamp: new Date().toISOString() });
  });

  // User & Settings
  app.get('/api/user', (_req, res) => {
    res.json(financeService.getPrimaryUser());
  });

  app.put('/api/user', (req, res, next) => {
    try {
      const updated = financeService.updateUser(req.body);
      res.json(updated);
    } catch (err) {
      next(err);
    }
  });

  // Dashboard & Analytics
  app.get('/api/dashboard', (req, res, next) => {
    try {
      const month = typeof req.query.month === 'string' ? req.query.month : undefined;
      res.json(financeService.getDashboardSummary(month));
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/analytics', (req, res, next) => {
    try {
      const month = typeof req.query.month === 'string' ? req.query.month : undefined;
      res.json(financeService.getAnalyticsSummary(month));
    } catch (err) {
      next(err);
    }
  });

  // Transactions CRUD & Search/Filter
  app.get('/api/transactions', (req, res, next) => {
    try {
      const txs = financeService.listTransactions({
        search: typeof req.query.search === 'string' ? req.query.search : undefined,
        month: typeof req.query.month === 'string' ? req.query.month : undefined,
        startDate: typeof req.query.startDate === 'string' ? req.query.startDate : undefined,
        endDate: typeof req.query.endDate === 'string' ? req.query.endDate : undefined,
        categoryId:
          typeof req.query.categoryId === 'string' && req.query.categoryId
            ? Number(req.query.categoryId)
            : undefined,
        paymentMethod:
          typeof req.query.paymentMethod === 'string' ? req.query.paymentMethod : undefined,
        type:
          req.query.type === 'income' || req.query.type === 'expense'
            ? (req.query.type as TransactionType)
            : undefined,
      });
      res.json(txs);
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/transactions', (req, res, next) => {
    try {
      const created = financeService.createTransaction(req.body);
      res.status(201).json(created);
    } catch (err) {
      next(err);
    }
  });

  app.put('/api/transactions/:id', (req, res, next) => {
    try {
      const updated = financeService.updateTransaction(Number(req.params.id), req.body);
      res.json(updated);
    } catch (err) {
      next(err);
    }
  });

  app.delete('/api/transactions/:id', (req, res, next) => {
    try {
      financeService.deleteTransaction(Number(req.params.id));
      res.json({ success: true });
    } catch (err) {
      next(err);
    }
  });

  // Categories CRUD
  app.get('/api/categories', (_req, res) => {
    res.json(financeService.listCategories());
  });

  app.post('/api/categories', (req, res, next) => {
    try {
      const created = financeService.createCategory(req.body);
      res.status(201).json(created);
    } catch (err) {
      next(err);
    }
  });

  app.put('/api/categories/:id', (req, res, next) => {
    try {
      const updated = financeService.updateCategory(Number(req.params.id), req.body);
      res.json(updated);
    } catch (err) {
      next(err);
    }
  });

  app.delete('/api/categories/:id', (req, res, next) => {
    try {
      financeService.deleteCategory(Number(req.params.id));
      res.json({ success: true });
    } catch (err) {
      next(err);
    }
  });

  // Monthly & Category Budgets
  app.get('/api/budgets', (req, res, next) => {
    try {
      const month =
        typeof req.query.month === 'string'
          ? req.query.month
          : new Date().toISOString().slice(0, 7);
      const dashboard = financeService.getDashboardSummary(month);
      res.json({
        month,
        limitAmount: dashboard.totalBudget,
        totalExpenses: dashboard.totalExpenses,
        remainingBalance: dashboard.remainingBalance,
        percentage: dashboard.budgetPercentage,
        alertLevel: dashboard.budgetAlertLevel,
        categoryBudgets: dashboard.categoryBudgets,
      });
    } catch (err) {
      next(err);
    }
  });

  app.put('/api/budgets/monthly', (req, res, next) => {
    try {
      const month = String(req.body.month || new Date().toISOString().slice(0, 7));
      const result = financeService.setMonthlyBudgetLimit(month, Number(req.body.limitAmount));
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  app.put('/api/budgets/category', (req, res, next) => {
    try {
      const month = String(req.body.month || new Date().toISOString().slice(0, 7));
      const categoryId = Number(req.body.categoryId);
      const limitAmount = Number(req.body.limitAmount);
      const updated = financeService.setCategoryBudget(categoryId, month, limitAmount);
      res.json(updated);
    } catch (err) {
      next(err);
    }
  });

  // Smart Payment Notification Processing & Android Companion Ingestion
  app.post('/api/notifications/parse', (req, res, next) => {
    try {
      const result = financeService.detectNotification({
        rawText: String(req.body.rawText || ''),
        sourceApp: req.body.sourceApp,
        fallbackDate: req.body.fallbackDate,
        queueAsPending: Boolean(req.body.queueAsPending),
      });
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  // Dedicated webhook endpoint for future Android NotificationListenerService companion app
  app.post('/api/notifications/ingest', (req, res, next) => {
    try {
      const expectedSecret = process.env.ANDROID_WEBHOOK_SECRET;
      const providedSecret = req.header('x-spendwise-secret');
      if (expectedSecret && providedSecret && providedSecret !== expectedSecret) {
        res.status(401).json({ error: 'Invalid Android companion webhook secret.' });
        return;
      }

      const title = String(req.body.title || '');
      const text = String(req.body.text || req.body.rawText || '');
      const combined = title && !text.toLowerCase().includes(title.toLowerCase())
        ? `${title}: ${text}`
        : text;

      const result = financeService.detectNotification({
        rawText: combined,
        sourceApp: req.body.sourceApp || req.body.packageName,
        queueAsPending: true,
      });
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/notifications/pending', (_req, res) => {
    res.json(financeService.listPendingNotifications());
  });

  app.post('/api/notifications/confirm', (req, res, next) => {
    try {
      const result = financeService.confirmNotification(req.body);
      res.status(201).json(result);
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/notifications/ignore', (req, res, next) => {
    try {
      const record = financeService.ignoreNotification(req.body);
      res.status(201).json(record);
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/notifications/history', (req, res) => {
    const limit = Number(req.query.limit || 30);
    res.json(financeService.listNotificationHistory(limit));
  });

  // Data Export & Management (Settings)
  app.get('/api/export', (_req, res) => {
    res.json(financeService.exportAllData());
  });

  app.post('/api/data/clear', (_req, res) => {
    financeService.clearTransactionsAndNotifications();
    res.json({ success: true });
  });

  app.post('/api/data/reset-demo', (_req, res) => {
    financeService.resetDemoData();
    res.json({ success: true });
  });

  // Serve built frontend in production if present
  const clientDist = path.resolve(process.cwd(), 'dist');
  if (fs.existsSync(path.join(clientDist, 'index.html'))) {
    app.use(express.static(clientDist));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api')) return next();
      res.sendFile(path.join(clientDist, 'index.html'));
    });
  }

  // Error handler
  app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
    const message = err?.message || 'Internal server error';
    const status = message.toLowerCase().includes('not found') ? 404 : 400;
    res.status(status).json({ error: message });
  });

  return app;
}

const isMainModule =
  Boolean(process.argv[1]) &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isMainModule) {
  const port = Number(process.env.PORT || 4000);
  const app = createApp();
  app.listen(port, () => {
    console.log(`SpendWise API server running on http://localhost:${port}`);
  });
}
