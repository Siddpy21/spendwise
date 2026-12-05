import assert from 'node:assert/strict';
import test from 'node:test';
import { createTestDb } from '../db.js';
import { parsePaymentNotification } from '../parser/notificationParser.js';
import { FinanceService } from '../services/financeService.js';

test('parsePaymentNotification extracts Google Pay UPI expense accurately', () => {
  const parsed = parsePaymentNotification(
    'Google Pay: You paid ₹450 to Starbucks using UPI.'
  );
  assert.equal(parsed.sourceApp, 'Google Pay');
  assert.equal(parsed.amount, 450);
  assert.equal(parsed.merchant, 'Starbucks');
  assert.equal(parsed.paymentMethod, 'UPI');
  assert.equal(parsed.type, 'expense');
  assert.equal(parsed.suggestedCategory, 'Food & Dining');
});

test('parsePaymentNotification extracts PhonePe, Paytm, and Bank SMS formats', () => {
  const phonePe = parsePaymentNotification(
    'PhonePe: Paid ₹1,250.50 to Swiggy via UPI Ref 432198'
  );
  assert.equal(phonePe.sourceApp, 'PhonePe');
  assert.equal(phonePe.amount, 1250.5);
  assert.equal(phonePe.merchant, 'Swiggy');
  assert.equal(phonePe.suggestedCategory, 'Food & Dining');

  const paytm = parsePaymentNotification(
    'Paytm: Rs. 299.00 paid to Uber India from Paytm Wallet'
  );
  assert.equal(paytm.sourceApp, 'Paytm');
  assert.equal(paytm.amount, 299);
  assert.equal(paytm.merchant, 'Uber India');
  assert.equal(paytm.paymentMethod, 'Wallet');
  assert.equal(paytm.suggestedCategory, 'Transportation');

  const iciciDebit = parsePaymentNotification(
    'ICICI Bank: Acct XX890 debited for Rs 850.00 on 04-12-2026; Amazon India credited.'
  );
  assert.equal(iciciDebit.type, 'expense');
  assert.equal(iciciDebit.amount, 850);
  assert.equal(iciciDebit.date, '2026-12-04');
  assert.equal(iciciDebit.merchant, 'Amazon India');
  assert.equal(iciciDebit.suggestedCategory, 'Shopping');

  const sbiCredit = parsePaymentNotification(
    'SBI: INR 15,000.00 credited to A/c X1234 on 01-12-2026 - Internship Stipend'
  );
  assert.equal(sbiCredit.type, 'income');
  assert.equal(sbiCredit.amount, 15000);
  assert.equal(sbiCredit.date, '2026-12-01');
});

test('FinanceService prevents duplicate notifications and updates dashboard & budgets', () => {
  const db = createTestDb();
  const service = new FinanceService(db);

  const month = new Date().toISOString().slice(0, 7);
  service.setMonthlyBudgetLimit(month, 20000);

  const raw = 'Google Pay: You paid ₹450 to Starbucks using UPI.';
  const firstDetect = service.detectNotification({ rawText: raw });
  assert.equal(firstDetect.isDuplicate, false);

  const confirmed = service.confirmNotification({
    rawText: raw,
    sourceApp: firstDetect.parsed.sourceApp,
    amount: firstDetect.parsed.amount,
    merchant: firstDetect.parsed.merchant,
    date: firstDetect.parsed.date,
    paymentMethod: firstDetect.parsed.paymentMethod,
    type: firstDetect.parsed.type,
    categoryName: 'Food & Dining',
  });
  assert.equal(confirmed.transaction.title, 'Starbucks');
  assert.equal(confirmed.notification.status, 'confirmed');

  // Re-detecting same notification must flag duplicate
  const secondDetect = service.detectNotification({ rawText: raw });
  assert.equal(secondDetect.isDuplicate, true);

  // Confirming again without override must throw and log duplicate_blocked
  assert.throws(() => {
    service.confirmNotification({
      rawText: raw,
      sourceApp: firstDetect.parsed.sourceApp,
      amount: firstDetect.parsed.amount,
      merchant: firstDetect.parsed.merchant,
      date: firstDetect.parsed.date,
      paymentMethod: firstDetect.parsed.paymentMethod,
      type: firstDetect.parsed.type,
      categoryName: 'Food & Dining',
    });
  }, /Duplicate notification blocked/);
});

test('Budget alerts trigger accurately at 70%, 90%, and 100%', () => {
  const db = createTestDb();
  const service = new FinanceService(db);
  service.clearTransactionsAndNotifications();

  const month = '2026-12';
  service.setMonthlyBudgetLimit(month, 10000);

  // 70% -> warning
  service.createTransaction({
    title: 'Rent',
    amount: 7000,
    date: '2026-12-02',
    categoryName: 'Bills & Utilities',
    paymentMethod: 'UPI',
    type: 'expense',
  });
  assert.equal(service.getDashboardSummary(month).budgetAlertLevel, 'warning');

  // 90% -> high
  service.createTransaction({
    title: 'Groceries',
    amount: 2000,
    date: '2026-12-03',
    categoryName: 'Food & Dining',
    paymentMethod: 'UPI',
    type: 'expense',
  });
  assert.equal(service.getDashboardSummary(month).budgetAlertLevel, 'high');

  // 100%+ -> exceeded
  service.createTransaction({
    title: 'Shopping',
    amount: 1500,
    date: '2026-12-04',
    categoryName: 'Shopping',
    paymentMethod: 'Credit Card',
    type: 'expense',
  });
  const summary = service.getDashboardSummary(month);
  assert.equal(summary.budgetAlertLevel, 'exceeded');
  assert.equal(summary.remainingBalance, -500);
});

test('Custom categories can be created, updated, and safely deleted', () => {
  const db = createTestDb();
  const service = new FinanceService(db);

  const created = service.createCategory({
    name: 'Hostel & Mess',
    icon: 'Home',
    color: '#0EA5E9',
  });
  assert.equal(created.name, 'Hostel & Mess');

  const tx = service.createTransaction({
    title: 'Hostel Fee',
    amount: 4500,
    date: '2026-12-05',
    categoryId: created.id,
    paymentMethod: 'UPI',
    type: 'expense',
  });
  assert.equal(tx.categoryName, 'Hostel & Mess');

  const updated = service.updateCategory(created.id, { name: 'Campus Living' });
  assert.equal(updated.name, 'Campus Living');

  service.deleteCategory(created.id);
  const reloadedTx = service.getTransactionById(tx.id);
  assert.equal(reloadedTx.categoryName, 'Others');
});
