import { useCallback, useEffect, useRef, useState } from 'react';
import { Check, Shapes, Target, Trash2, X } from 'lucide-react';
import { api } from './api/client';
import { Layout } from './components/Layout';
import { NotificationDetectedModal } from './components/NotificationDetectedModal';
import { TransactionModal } from './components/TransactionModal';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { AndroidIntegrationPage } from './pages/AndroidIntegrationPage';
import { BudgetsPage } from './pages/BudgetsPage';
import { CategoriesPage } from './pages/CategoriesPage';
import { DashboardPage } from './pages/DashboardPage';
import { NotificationSimulatorPage } from './pages/NotificationSimulatorPage';
import { SettingsPage } from './pages/SettingsPage';
import { TransactionsPage } from './pages/TransactionsPage';
import type {
  AnalyticsSummary,
  Category,
  CategoryBudgetItem,
  DashboardSummary,
  DetectionResult,
  NavTab,
  NotificationRecord,
  Transaction,
  TransactionType,
  UserProfile,
} from './types';
import { formatCurrency, formatMonthHeading, getCurrentMonthKey } from './utils/format';
import { AVAILABLE_ICON_NAMES, CATEGORY_COLORS, CategoryIcon } from './utils/icons';
import { triggerPaymentAppNotification } from './utils/notifications';

export function App() {
  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [selectedMonth, setSelectedMonth] = useState<string>(getCurrentMonthKey);
  const [isDark, setIsDark] = useState<boolean>(() => {
    const saved = localStorage.getItem('spendwise-theme');
    return saved ? saved === 'dark' : true;
  });
  const [globalSearch, setGlobalSearch] = useState('');
  const [txCategoryFilter, setTxCategoryFilter] = useState<string>('ALL');

  const [user, setUser] = useState<UserProfile | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [dashboard, setDashboard] = useState<DashboardSummary | null>(null);
  const [analytics, setAnalytics] = useState<AnalyticsSummary | null>(null);
  const [notificationHistory, setNotificationHistory] = useState<NotificationRecord[]>(
    []
  );
  const [pendingNotifications, setPendingNotifications] = useState<NotificationRecord[]>(
    []
  );

  // Payment Detection Modal
  const [pendingDetection, setPendingDetection] = useState<DetectionResult | null>(
    null
  );
  const [latestDetection, setLatestDetection] = useState<DetectionResult | null>(null);
  const seenPendingIdsRef = useRef<Set<number>>(new Set());

  // Transaction Modal
  const [txModalOpen, setTxModalOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [txDefaultType, setTxDefaultType] = useState<TransactionType>('expense');

  // Budget Modal
  const [budgetModalOpen, setBudgetModalOpen] = useState(false);
  const [editingBudgetCat, setEditingBudgetCat] = useState<CategoryBudgetItem | null>(
    null
  );
  const [budgetAmountInput, setBudgetAmountInput] = useState('');
  const [budgetError, setBudgetError] = useState('');

  // Category Modal
  const [categoryModalOpen, setCategoryModalOpen] = useState(false);
  const [editingCat, setEditingCat] = useState<Category | null>(null);
  const [catNameInput, setCatNameInput] = useState('');
  const [catBudgetInput, setCatBudgetInput] = useState('');
  const [catColorInput, setCatColorInput] = useState(CATEGORY_COLORS[0]);
  const [catIconInput, setCatIconInput] = useState('Gift');
  const [catError, setCatError] = useState('');

  // Confirm Delete / Wipe Modal
  const [confirmAction, setConfirmAction] = useState<
    | { kind: 'deleteTx'; tx: Transaction }
    | { kind: 'wipeAll' }
    | null
  >(null);

  const [toast, setToast] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  const showToast = useCallback(
    (text: string, type: 'success' | 'error' = 'success') => {
      setToast({ text, type });
      setTimeout(() => {
        setToast((prev) => (prev?.text === text ? null : prev));
      }, 4000);
    },
    []
  );

  const toggleTheme = () => {
    setIsDark((prev) => {
      const next = !prev;
      localStorage.setItem('spendwise-theme', next ? 'dark' : 'light');
      return next;
    });
  };

  const refreshAll = useCallback(async () => {
    const [u, cats, txs, dash, anal, hist, pending] = await Promise.all([
      api.getUser(),
      api.listCategories(),
      api.listTransactions(),
      api.getDashboard(selectedMonth),
      api.getAnalytics(selectedMonth),
      api.listNotificationHistory(),
      api.listPendingNotifications(),
    ]);
    setUser(u);
    setCategories(cats);
    setTransactions(txs);
    setDashboard(dash);
    setAnalytics(anal);
    setNotificationHistory(hist);
    setPendingNotifications(pending);
  }, [selectedMonth]);

  useEffect(() => {
    refreshAll().catch((err) => {
      showToast(err instanceof Error ? err.message : 'Failed to load data.', 'error');
    });
  }, [refreshAll, showToast]);

  const toDetectionResult = useCallback(
    (rec: NotificationRecord): DetectionResult => ({
      pendingId: rec.id,
      isDuplicate: false,
      parsed: {
        rawText: rec.rawText,
        fingerprint: rec.fingerprint,
        sourceApp: rec.sourceApp,
        amount: rec.parsedAmount,
        merchant: rec.parsedMerchant,
        date: rec.parsedDate,
        paymentMethod: rec.parsedPaymentMethod,
        type: rec.parsedType,
        suggestedCategory: rec.suggestedCategory,
        suggestionReason: `Auto-detected from ${rec.sourceApp}`,
        confidence: 0.9,
      },
    }),
    []
  );

  // Poll for externally ingested payment notifications (e.g. Android companion app)
  useEffect(() => {
    const timer = setInterval(async () => {
      try {
        const pending = await api.listPendingNotifications();
        setPendingNotifications(pending);
        if (pending.length > 0) {
          const newest = pending[0];
          if (!seenPendingIdsRef.current.has(newest.id)) {
            seenPendingIdsRef.current.add(newest.id);
            const detection = toDetectionResult(newest);
            setLatestDetection(detection);
            triggerPaymentAppNotification(
              detection,
              user?.currency || 'INR',
              () => setPendingDetection(detection)
            );
            setPendingDetection((curr) => curr || detection);
          }
        }
      } catch {
        // Ignore transient polling failures
      }
    }, 4000);
    return () => clearInterval(timer);
  }, [toDetectionResult, user?.currency]);

  const handleDetectionReady = useCallback(
    (detection: DetectionResult) => {
      setLatestDetection(detection);
      setPendingDetection(detection);
      triggerPaymentAppNotification(
        detection,
        user?.currency || 'INR',
        () => setPendingDetection(detection)
      );
    },
    [user?.currency]
  );

  const handleSimulateNotification = async (rawText: string, sourceApp?: string) => {
    const detection = await api.parseNotification(rawText, sourceApp);
    handleDetectionReady(detection);
  };

  const handleQuickSimulateSample = () => {
    handleSimulateNotification(
      'Google Pay: You paid ₹450 to Starbucks using UPI.',
      'Google Pay'
    ).catch((err) => {
      showToast(err instanceof Error ? err.message : 'Simulation failed.', 'error');
    });
  };

  const handleConfirmNotification = async (payload: {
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
  }) => {
    await api.confirmNotification(payload);
    setPendingDetection(null);
    await refreshAll();
    showToast(
      `Saved ${formatCurrency(payload.amount, user?.currency || 'INR')} to ${
        payload.categoryName
      }`
    );
  };

  const handleIgnoreNotification = async (detection: DetectionResult) => {
    await api.ignoreNotification({
      rawText: detection.parsed.rawText,
      sourceApp: detection.parsed.sourceApp,
      parsedAmount: detection.parsed.amount,
      parsedMerchant: detection.parsed.merchant,
      parsedDate: detection.parsed.date,
      parsedPaymentMethod: detection.parsed.paymentMethod,
      parsedType: detection.parsed.type,
      suggestedCategory: detection.parsed.suggestedCategory,
      pendingId: detection.pendingId,
    });
    setPendingDetection(null);
    await refreshAll();
    showToast('Payment ignored. Nothing was saved.');
  };

  const handleSaveTransaction = async (payload: {
    id?: number;
    title: string;
    amount: number;
    date: string;
    categoryId: number | null;
    paymentMethod: string;
    type: TransactionType;
    notes: string;
  }) => {
    if (payload.id) {
      await api.updateTransaction(payload.id, payload);
      showToast('Transaction updated');
    } else {
      await api.createTransaction(payload);
      showToast('Transaction saved');
    }
    await refreshAll();
  };

  const handleDeleteTransactionDirect = async (id: number) => {
    await api.deleteTransaction(id);
    await refreshAll();
    showToast('Deleted');
  };

  const openMonthlyBudgetModal = () => {
    setEditingBudgetCat(null);
    setBudgetAmountInput(String(dashboard?.totalBudget ?? 25000));
    setBudgetError('');
    setBudgetModalOpen(true);
  };

  const openCategoryBudgetModal = (cb: CategoryBudgetItem) => {
    setEditingBudgetCat(cb);
    setBudgetAmountInput(String(cb.limitAmount || 2000));
    setBudgetError('');
    setBudgetModalOpen(true);
  };

  const handleSaveBudget = async (e: React.FormEvent) => {
    e.preventDefault();
    const val = Number(budgetAmountInput);
    if (!Number.isFinite(val) || val < 0) {
      setBudgetError('Enter a valid amount (0 or higher).');
      return;
    }
    try {
      if (editingBudgetCat) {
        await api.setCategoryBudget(selectedMonth, editingBudgetCat.categoryId, val);
        showToast(`${editingBudgetCat.categoryName} budget updated`);
      } else {
        await api.setMonthlyBudget(selectedMonth, val);
        showToast('Monthly budget updated');
      }
      setBudgetModalOpen(false);
      await refreshAll();
    } catch (err) {
      setBudgetError(err instanceof Error ? err.message : 'Unable to save budget.');
    }
  };

  const openCreateCategoryModal = () => {
    setEditingCat(null);
    setCatNameInput('');
    setCatBudgetInput('');
    setCatColorInput(CATEGORY_COLORS[0]);
    setCatIconInput('Gift');
    setCatError('');
    setCategoryModalOpen(true);
  };

  const openEditCategoryModal = (cat: Category) => {
    setEditingCat(cat);
    setCatNameInput(cat.name);
    setCatBudgetInput('');
    setCatColorInput(cat.color);
    setCatIconInput(cat.icon);
    setCatError('');
    setCategoryModalOpen(true);
  };

  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = catNameInput.trim();
    if (!name || name.length < 2) {
      setCatError('Give the category a name (at least 2 characters).');
      return;
    }
    try {
      if (editingCat) {
        await api.updateCategory(editingCat.id, {
          name,
          icon: catIconInput,
          color: catColorInput,
        });
        showToast(`${name} updated`);
      } else {
        const budgetLimit = Number(catBudgetInput) || 0;
        await api.createCategory({
          name,
          icon: catIconInput,
          color: catColorInput,
          budgetLimit,
          month: selectedMonth,
        });
        showToast(`${name} added`);
      }
      setCategoryModalOpen(false);
      await refreshAll();
    } catch (err) {
      setCatError(err instanceof Error ? err.message : 'Failed to save category.');
    }
  };

  const handleDeleteCategory = async (cat: Category) => {
    try {
      await api.deleteCategory(cat.id);
      await refreshAll();
      showToast(`${cat.name} deleted (transactions moved to Others)`);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Unable to delete category.',
        'error'
      );
    }
  };

  const handleConfirmDeleteOrWipe = async () => {
    if (!confirmAction) return;
    if (confirmAction.kind === 'wipeAll') {
      await api.clearData();
      showToast('All transactions deleted');
    } else {
      await api.deleteTransaction(confirmAction.tx.id);
      showToast('Deleted');
    }
    setConfirmAction(null);
    await refreshAll();
  };

  const handleUpdateUser = async (payload: Partial<UserProfile>) => {
    await api.updateUser(payload);
    await refreshAll();
    showToast('Profile & preferences saved');
  };

  const handleExportJson = async () => {
    const data = await api.exportAllData();
    const blob = new Blob([JSON.stringify(data, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'spendwise-backup.json';
    link.click();
    URL.revokeObjectURL(url);
    showToast('JSON backup exported');
  };

  const handleResetDemoData = async () => {
    await api.resetDemoData();
    await refreshAll();
    showToast('Demo data restored');
  };

  const currency = user?.currency || 'INR';

  return (
    <>
      <Layout
        activeTab={activeTab}
        onTabChange={(tab) => {
          if (tab !== 'transactions') setTxCategoryFilter('ALL');
          setActiveTab(tab);
        }}
        selectedMonth={selectedMonth}
        onMonthChange={setSelectedMonth}
        isDark={isDark}
        onToggleTheme={toggleTheme}
        globalSearch={globalSearch}
        onGlobalSearchChange={setGlobalSearch}
        user={user}
        dashboard={dashboard}
        pendingNotifications={pendingNotifications}
        onOpenPendingNotification={(rec) =>
          setPendingDetection(toDetectionResult(rec))
        }
        onQuickSimulate={handleQuickSimulateSample}
        onAddTransaction={() => {
          setEditingTx(null);
          setTxDefaultType('expense');
          setTxModalOpen(true);
        }}
        onOpenBudgetModal={openMonthlyBudgetModal}
        onOpenCategoryModal={openCreateCategoryModal}
      >
        {activeTab === 'dashboard' && (
          <DashboardPage
            summary={dashboard}
            currency={currency}
            isDark={isDark}
            warningPct={user?.budgetWarningPct ?? 70}
            highPct={user?.budgetHighPct ?? 90}
            pendingNotifications={pendingNotifications}
            onOpenPendingNotification={(rec) =>
              setPendingDetection(toDetectionResult(rec))
            }
            onNavigate={setActiveTab}
            onEditTransaction={(tx) => {
              setEditingTx(tx);
              setTxModalOpen(true);
            }}
            onDeleteTransaction={handleDeleteTransactionDirect}
            onSimulateSample={handleQuickSimulateSample}
          />
        )}

        {activeTab === 'notifications' && (
          <NotificationSimulatorPage
            history={notificationHistory}
            latestDetection={latestDetection}
            currency={currency}
            onSimulateNotification={handleSimulateNotification}
            onReviewLatest={() => {
              if (latestDetection) setPendingDetection(latestDetection);
              else handleQuickSimulateSample();
            }}
          />
        )}

        {activeTab === 'transactions' && (
          <TransactionsPage
            transactions={transactions}
            categories={categories}
            currency={currency}
            isDark={isDark}
            globalSearch={globalSearch}
            initialCategoryFilter={txCategoryFilter}
            onAddTransaction={(defaultType) => {
              setEditingTx(null);
              setTxDefaultType(defaultType);
              setTxModalOpen(true);
            }}
            onEditTransaction={(tx) => {
              setEditingTx(tx);
              setTxModalOpen(true);
            }}
            onRequestDelete={(tx) => setConfirmAction({ kind: 'deleteTx', tx })}
          />
        )}

        {activeTab === 'budgets' && (
          <BudgetsPage
            summary={dashboard}
            currency={currency}
            isDark={isDark}
            warningPct={user?.budgetWarningPct ?? 70}
            onEditMonthlyBudget={openMonthlyBudgetModal}
            onEditCategoryBudget={openCategoryBudgetModal}
          />
        )}

        {activeTab === 'analytics' && (
          <AnalyticsPage analytics={analytics} currency={currency} isDark={isDark} />
        )}

        {activeTab === 'categories' && (
          <CategoriesPage
            categories={categories}
            transactions={transactions}
            selectedMonth={selectedMonth}
            currency={currency}
            isDark={isDark}
            onOpenCreate={openCreateCategoryModal}
            onOpenEdit={openEditCategoryModal}
            onDeleteCategory={handleDeleteCategory}
            onViewCategoryTransactions={(catId) => {
              setTxCategoryFilter(String(catId));
              setActiveTab('transactions');
            }}
          />
        )}

        {activeTab === 'android' && (
          <AndroidIntegrationPage onDetectionReceived={handleDetectionReady} />
        )}

        {activeTab === 'settings' && (
          <SettingsPage
            user={user}
            isDark={isDark}
            onToggleDark={toggleTheme}
            onUpdateUser={handleUpdateUser}
            onOpenMonthlyBudget={openMonthlyBudgetModal}
            onExportJson={handleExportJson}
            onRequestWipe={() => setConfirmAction({ kind: 'wipeAll' })}
            onResetDemoData={handleResetDemoData}
          />
        )}
      </Layout>

      {/* Wrapper inheriting theme tokens for all portals/modals */}
      <div className={isDark ? 'sw dark' : 'sw'} style={{ minHeight: 0 }}>
        {/* 1. Smart Payment Notification Modal */}
        <NotificationDetectedModal
          detection={pendingDetection}
          categories={categories}
          currency={currency}
          isDark={isDark}
          onConfirm={handleConfirmNotification}
          onIgnore={handleIgnoreNotification}
          onClose={() => setPendingDetection(null)}
        />

        {/* 2. Add/Edit Transaction Modal */}
        <TransactionModal
          isOpen={txModalOpen}
          editingTransaction={editingTx}
          defaultType={txDefaultType}
          categories={categories}
          onSave={handleSaveTransaction}
          onClose={() => setTxModalOpen(false)}
        />

        {/* 3. Monthly / Category Budget Modal */}
        {budgetModalOpen && (
          <div
            className="fixed inset-0 z-50 flex items-end sm:items-start justify-center sm:pt-28 p-0 sm:p-5"
            style={{ background: 'rgba(15,27,76,0.55)', backdropFilter: 'blur(4px)' }}
          >
            <div
              role="dialog"
              aria-modal="true"
              className="w-full max-w-[460px] rounded-t-[24px] sm:rounded-[24px] p-6 flex flex-col gap-4"
              style={{
                background: 'var(--surface)',
                border: '1px solid var(--line)',
                boxShadow: '0 30px 80px rgba(8,14,45,0.45)',
              }}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span
                    className="sw-tile"
                    style={{ background: 'var(--tint)', color: 'var(--accent)' }}
                  >
                    <Target className="w-5 h-5" />
                  </span>
                  <div>
                    <h2
                      className="text-[19px] font-extrabold"
                      style={{ color: 'var(--head)' }}
                    >
                      {editingBudgetCat
                        ? `Edit ${editingBudgetCat.categoryName} budget`
                        : 'Set Monthly Budget'}
                    </h2>
                    <p className="sw-muted">
                      Applies for {formatMonthHeading(selectedMonth)}
                    </p>
                  </div>
                </div>
                <button
                  className="sw-ibtn"
                  onClick={() => setBudgetModalOpen(false)}
                  aria-label="Close dialog"
                >
                  <X className="w-[18px] h-[18px]" />
                </button>
              </div>

              <form onSubmit={handleSaveBudget} className="space-y-4">
                <label className="flex flex-col gap-1.5 text-[13px] font-semibold">
                  Budget amount ({currency})
                  <input
                    type="number"
                    min="0"
                    step="100"
                    value={budgetAmountInput}
                    onChange={(e) => {
                      setBudgetAmountInput(e.target.value);
                      setBudgetError('');
                    }}
                    className="sw-field text-[22px] font-bold"
                    style={{ minHeight: 56 }}
                  />
                </label>
                {budgetError && (
                  <p className="text-[13px] font-semibold" style={{ color: 'var(--red)' }}>
                    {budgetError}
                  </p>
                )}
                <div className="flex justify-end gap-2.5">
                  <button
                    type="button"
                    className="sw-btn"
                    onClick={() => setBudgetModalOpen(false)}
                  >
                    Cancel
                  </button>
                  <button type="submit" className="sw-btn pri">
                    Save budget
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* 4. Add/Edit Category Modal */}
        {categoryModalOpen && (
          <div
            className="fixed inset-0 z-50 flex items-end sm:items-start justify-center sm:pt-20 p-0 sm:p-5"
            style={{ background: 'rgba(15,27,76,0.55)', backdropFilter: 'blur(4px)' }}
          >
            <div
              role="dialog"
              aria-modal="true"
              className="w-full max-w-[480px] rounded-t-[24px] sm:rounded-[24px] p-6 flex flex-col gap-4 max-h-[92vh] overflow-y-auto"
              style={{
                background: 'var(--surface)',
                border: '1px solid var(--line)',
                boxShadow: '0 30px 80px rgba(8,14,45,0.45)',
              }}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span
                    className="sw-tile"
                    style={{ background: 'var(--tint)', color: 'var(--accent)' }}
                  >
                    <Shapes className="w-5 h-5" />
                  </span>
                  <div>
                    <h2
                      className="text-[19px] font-extrabold"
                      style={{ color: 'var(--head)' }}
                    >
                      {editingCat ? 'Edit category' : 'Add custom category'}
                    </h2>
                    <p className="sw-muted">Pick a name, color and icon</p>
                  </div>
                </div>
                <button
                  className="sw-ibtn"
                  onClick={() => setCategoryModalOpen(false)}
                  aria-label="Close dialog"
                >
                  <X className="w-[18px] h-[18px]" />
                </button>
              </div>

              <form onSubmit={handleSaveCategory} className="space-y-4">
                <label className="flex flex-col gap-1.5 text-[13px] font-semibold">
                  Category name
                  <input
                    className="sw-field"
                    placeholder="e.g. Hostel & Mess"
                    value={catNameInput}
                    onChange={(e) => {
                      setCatNameInput(e.target.value);
                      setCatError('');
                    }}
                  />
                </label>

                {!editingCat && (
                  <label className="flex flex-col gap-1.5 text-[13px] font-semibold">
                    Monthly budget (optional)
                    <input
                      type="number"
                      min="0"
                      step="100"
                      className="sw-field"
                      placeholder="1000"
                      value={catBudgetInput}
                      onChange={(e) => setCatBudgetInput(e.target.value)}
                    />
                  </label>
                )}

                <div className="flex flex-col gap-2 text-[13px] font-semibold">
                  <span>Color</span>
                  <div className="flex flex-wrap gap-2">
                    {CATEGORY_COLORS.map((c) => {
                      const active = catColorInput === c;
                      return (
                        <button
                          key={c}
                          type="button"
                          onClick={() => setCatColorInput(c)}
                          aria-pressed={active}
                          className="w-10 h-10 rounded-full transition"
                          style={{
                            background: c,
                            border: '3px solid var(--surface)',
                            boxShadow: active ? '0 0 0 3px var(--text)' : 'none',
                          }}
                        />
                      );
                    })}
                  </div>
                </div>

                <div className="flex flex-col gap-2 text-[13px] font-semibold">
                  <span>Icon</span>
                  <div className="flex flex-wrap gap-2">
                    {AVAILABLE_ICON_NAMES.map((iconName) => {
                      const active = catIconInput === iconName;
                      return (
                        <button
                          key={iconName}
                          type="button"
                          onClick={() => setCatIconInput(iconName)}
                          aria-pressed={active}
                          className="w-11 h-11 flex items-center justify-center rounded-xl transition"
                          style={{
                            border: active
                              ? '2px solid #4f46e5'
                              : '2px solid var(--line)',
                            background: active ? 'var(--tint)' : 'var(--surface)',
                          }}
                        >
                          <CategoryIcon name={iconName} className="w-[18px] h-[18px]" />
                        </button>
                      );
                    })}
                  </div>
                </div>

                {catError && (
                  <p className="text-[13px] font-semibold" style={{ color: 'var(--red)' }}>
                    {catError}
                  </p>
                )}

                <div className="flex justify-end gap-2.5 pt-1">
                  <button
                    type="button"
                    className="sw-btn"
                    onClick={() => setCategoryModalOpen(false)}
                  >
                    Cancel
                  </button>
                  <button type="submit" className="sw-btn pri">
                    {editingCat ? 'Save category' : 'Create category'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* 5. Confirm Delete / Wipe Modal */}
        {confirmAction && (
          <div
            className="fixed inset-0 z-50 flex items-end sm:items-start justify-center sm:pt-28 p-0 sm:p-5"
            style={{ background: 'rgba(15,27,76,0.55)', backdropFilter: 'blur(4px)' }}
          >
            <div
              role="dialog"
              aria-modal="true"
              className="w-full max-w-[460px] rounded-t-[24px] sm:rounded-[24px] p-6 flex flex-col gap-4"
              style={{
                background: 'var(--surface)',
                border: '1px solid var(--line)',
                boxShadow: '0 30px 80px rgba(8,14,45,0.45)',
              }}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span
                    className="sw-tile"
                    style={{ background: 'var(--red-bg)', color: 'var(--red)' }}
                  >
                    <Trash2 className="w-5 h-5" />
                  </span>
                  <div>
                    <h2
                      className="text-[19px] font-extrabold"
                      style={{ color: 'var(--head)' }}
                    >
                      {confirmAction.kind === 'wipeAll'
                        ? 'Delete all transactions?'
                        : 'Delete transaction?'}
                    </h2>
                    <p className="sw-muted">This cannot be undone</p>
                  </div>
                </div>
                <button
                  className="sw-ibtn"
                  onClick={() => setConfirmAction(null)}
                  aria-label="Close dialog"
                >
                  <X className="w-[18px] h-[18px]" />
                </button>
              </div>

              <p className="text-sm">
                {confirmAction.kind === 'wipeAll'
                  ? `All ${transactions.length} transactions and notification records will be removed from this account.`
                  : `${confirmAction.tx.title} · ${formatCurrency(
                      confirmAction.tx.amount,
                      currency
                    )} will be removed.`}
              </p>

              <div className="flex justify-end gap-2.5">
                <button
                  type="button"
                  className="sw-btn"
                  onClick={() => setConfirmAction(null)}
                >
                  Keep
                </button>
                <button
                  type="button"
                  className="sw-btn danger"
                  onClick={handleConfirmDeleteOrWipe}
                >
                  Delete
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Toast Notification */}
        {toast && (
          <div
            role="status"
            className="fixed top-[74px] right-3 sm:right-6 left-3 sm:left-auto min-w-[280px] z-50 rounded-[14px] py-1.5 pl-4 pr-2 flex items-center gap-2.5 font-semibold text-white"
            style={{
              background: toast.type === 'error' ? '#b91c1c' : '#065f46',
              boxShadow: '0 12px 32px rgba(6,95,70,0.35)',
            }}
          >
            <Check className="w-[18px] h-[18px] shrink-0" />
            <span className="flex-1 text-sm">{toast.text}</span>
            <button
              onClick={() => setToast(null)}
              className="sw-ibtn text-white"
              style={{ width: 32, height: 32 }}
              aria-label="Dismiss message"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    </>
  );
}

export default App;
