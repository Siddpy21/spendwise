import { useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  BarChart3,
  Bell,
  BellRing,
  Calendar,
  Menu,
  Moon,
  MoreHorizontal,
  Plus,
  ScanLine,
  Search,
  Settings,
  Shapes,
  Smartphone,
  Sparkles,
  Sun,
  Target,
  TrendingUp,
  Wallet,
  X,
} from 'lucide-react';
import type {
  CurrencyCode,
  DashboardSummary,
  NavTab,
  NotificationRecord,
  UserProfile,
} from '../types';
import {
  formatCurrency,
  formatMonthHeading,
  getRecentMonthOptions,
} from '../utils/format';

interface LayoutProps {
  activeTab: NavTab;
  onTabChange: (tab: NavTab) => void;
  selectedMonth: string;
  onMonthChange: (month: string) => void;
  isDark: boolean;
  onToggleTheme: () => void;
  globalSearch: string;
  onGlobalSearchChange: (q: string) => void;
  user: UserProfile | null;
  dashboard: DashboardSummary | null;
  pendingNotifications: NotificationRecord[];
  onOpenPendingNotification: (rec: NotificationRecord) => void;
  onQuickSimulate: () => void;
  onAddTransaction: () => void;
  onOpenBudgetModal: () => void;
  onOpenCategoryModal: () => void;
  children: React.ReactNode;
}

const NAV_ITEMS: Array<{
  id: NavTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'dashboard', label: 'Dashboard', icon: BarChart3 },
  { id: 'transactions', label: 'Transactions', icon: ArrowLeftRight },
  { id: 'notifications', label: 'Smart Detection', icon: ScanLine },
  { id: 'categories', label: 'Categories', icon: Shapes },
  { id: 'budgets', label: 'Monthly Budget', icon: Target },
  { id: 'analytics', label: 'Analytics', icon: TrendingUp },
  { id: 'android', label: 'Android Listener', icon: Smartphone },
  { id: 'settings', label: 'Settings', icon: Settings },
];

const PAGE_TITLES: Record<NavTab, [string, string]> = {
  dashboard: ['Dashboard', 'Your monthly money overview'],
  transactions: ['Transactions', 'All income and expenses'],
  notifications: [
    'Smart Expense Detection',
    'Turn payment notifications into categorized expenses',
  ],
  categories: ['Categories', 'Spending by category & custom groups'],
  budgets: ['Monthly Budget', 'Plan limits and catch overspending early'],
  analytics: ['Analytics', 'Patterns in your spending'],
  android: [
    'Android Notification Listener',
    'Companion service integration & live webhook bridge',
  ],
  settings: ['Settings', 'Profile, appearance, preferences and privacy'],
};

export function Layout({
  activeTab,
  onTabChange,
  selectedMonth,
  onMonthChange,
  isDark,
  onToggleTheme,
  globalSearch,
  onGlobalSearchChange,
  user,
  dashboard,
  pendingNotifications,
  onOpenPendingNotification,
  onQuickSimulate,
  onAddTransaction,
  onOpenBudgetModal,
  onOpenCategoryModal,
  children,
}: LayoutProps) {
  const [notesOpen, setNotesOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const currency: CurrencyCode = user?.currency || 'INR';
  const monthOptions = getRecentMonthOptions(6);
  const initials = (user?.name || 'SW')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  // Compute remaining days in selected month for daily pace
  const [yStr, mStr] = selectedMonth.split('-');
  const daysInMonth = new Date(Number(yStr), Number(mStr), 0).getDate();
  const now = new Date();
  const currentMonthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(
    2,
    '0'
  )}`;
  const daysLeft =
    selectedMonth === currentMonthKey
      ? Math.max(1, daysInMonth - now.getDate() + 1)
      : daysInMonth;

  const remaining = dashboard?.remainingBalance ?? 0;
  const perDay = Math.max(0, remaining) / daysLeft;

  // Dynamic popover alerts
  const alertItems: Array<{
    title: string;
    sub: string;
    tone: 'red' | 'amber' | 'green' | 'indigo';
    action?: () => void;
  }> = [];

  for (const p of pendingNotifications.slice(0, 3)) {
    alertItems.push({
      title: `${p.sourceApp}: ${formatCurrency(p.parsedAmount, currency)} to ${
        p.parsedMerchant
      }`,
      sub: 'Waiting for you to choose a category — click to categorize',
      tone: 'indigo',
      action: () => {
        setNotesOpen(false);
        onOpenPendingNotification(p);
      },
    });
  }

  if (dashboard) {
    for (const cb of dashboard.categoryBudgets) {
      if (cb.limitAmount > 0 && (cb.alertLevel === 'exceeded' || cb.alertLevel === 'high')) {
        alertItems.push({
          title:
            cb.alertLevel === 'exceeded'
              ? `${cb.categoryName} is over budget`
              : `${cb.categoryName} near its limit`,
          sub: `${formatCurrency(cb.spentAmount, currency)} spent of ${formatCurrency(
            cb.limitAmount,
            currency
          )} (${cb.percentage.toFixed(0)}%)`,
          tone: cb.alertLevel === 'exceeded' ? 'red' : 'amber',
          action: () => {
            setNotesOpen(false);
            onTabChange('budgets');
          },
        });
      }
    }
    if (dashboard.totalIncome > 0) {
      alertItems.push({
        title: 'Monthly income tracked',
        sub: `${formatCurrency(dashboard.totalIncome, currency)} received in ${formatMonthHeading(
          dashboard.month
        )}`,
        tone: 'green',
      });
    }
  }

  const hasAlerts =
    pendingNotifications.length > 0 ||
    (dashboard?.budgetAlertLevel ?? 'ok') !== 'ok' ||
    alertItems.some((a) => a.tone === 'red' || a.tone === 'amber');

  const [pageTitle, pageSub] = PAGE_TITLES[activeTab];
  const monthSub =
    activeTab === 'dashboard' || activeTab === 'categories'
      ? `${pageSub} · ${formatMonthHeading(selectedMonth)}`
      : pageSub;

  const renderNavLinks = (closeMenu?: () => void) => (
    <>
      {NAV_ITEMS.map((item) => {
        const Icon = item.icon;
        const on = activeTab === item.id;
        return (
          <button
            key={item.id}
            onClick={() => {
              onTabChange(item.id);
              closeMenu?.();
            }}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '12px',
              minHeight: '44px',
              padding: '0 12px',
              border: 0,
              borderRadius: '12px',
              textAlign: 'left',
              fontWeight: on ? 700 : 500,
              background: on ? 'var(--tint)' : 'transparent',
              color: on ? 'var(--accent2)' : 'var(--soft)',
              width: '100%',
            }}
          >
            <span className="flex items-center gap-3">
              <Icon className="w-[18px] h-[18px] shrink-0" />
              <span>{item.label}</span>
            </span>
            {item.id === 'notifications' && pendingNotifications.length > 0 && (
              <span className="rounded-full bg-indigo-600 text-white text-[10px] font-bold px-2 py-0.5">
                {pendingNotifications.length}
              </span>
            )}
          </button>
        );
      })}

      {/* Sidebar Navy Pace Card */}
      <div
        className="mt-6 rounded-2xl p-4 flex flex-col gap-2 text-white"
        style={{ background: 'var(--navy)' }}
      >
        <p className="text-xs text-indigo-200">
          Left to spend in {formatMonthHeading(selectedMonth).split(' ')[0]}
        </p>
        <p className="text-[22px] font-extrabold tracking-tight">
          {formatCurrency(remaining, currency)}
        </p>
        <p className="text-xs text-indigo-200">
          {formatCurrency(perDay, currency)} a day for {daysLeft} days
        </p>
      </div>
    </>
  );

  return (
    <div className={`sw ${isDark ? 'dark' : ''} flex flex-col min-h-screen`}>
      {/* Top Header */}
      <header
        className="sticky top-0 z-30 flex items-center gap-3 sm:gap-4 px-4 sm:px-5 py-3 flex-none"
        style={{
          background: 'var(--surface)',
          borderBottom: '1px solid var(--line)',
        }}
      >
        <button
          onClick={() => setMobileNavOpen(true)}
          className="lg:hidden sw-ibtn"
          aria-label="Open menu"
        >
          <Menu className="w-5 h-5" />
        </button>

        {/* Brand */}
        <button
          onClick={() => onTabChange('dashboard')}
          className="flex items-center gap-2.5 lg:w-[212px] shrink-0 text-left"
        >
          <span
            className="sw-tile text-white"
            style={{ width: 38, height: 38, background: 'var(--navy)' }}
          >
            <Wallet className="w-5 h-5" />
          </span>
          <span
            className="text-[19px] font-extrabold tracking-tight"
            style={{ color: 'var(--head)' }}
          >
            SpendWise
          </span>
        </button>

        {/* Global Search Bar */}
        <label
          className="hidden md:flex items-center gap-2.5 flex-1 max-w-[420px] h-11 px-3.5 rounded-xl cursor-text"
          style={{ background: 'var(--subtle)', color: 'var(--muted)' }}
        >
          <Search className="w-[18px] h-[18px] shrink-0" />
          <input
            aria-label="Search transactions"
            placeholder="Search merchants, categories…"
            value={globalSearch}
            onChange={(e) => {
              onGlobalSearchChange(e.target.value);
              if (activeTab !== 'transactions') onTabChange('transactions');
            }}
            className="bg-transparent border-0 outline-none w-full text-sm"
            style={{ color: 'var(--text)' }}
          />
        </label>

        {/* Right Toolbar */}
        <div className="flex items-center gap-1.5 sm:gap-2 ml-auto">
          {/* Month Selector */}
          <div className="relative hidden sm:flex items-center">
            <Calendar
              className="w-4 h-4 absolute left-3 pointer-events-none"
              style={{ color: 'var(--muted)' }}
            />
            <select
              value={selectedMonth}
              onChange={(e) => onMonthChange(e.target.value)}
              aria-label="Select month"
              className="sw-field text-xs font-semibold pl-9 pr-3 py-0"
              style={{ minHeight: 40, width: 'auto' }}
            >
              {monthOptions.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </select>
          </div>

          {/* Theme Toggle */}
          <button
            className="sw-ibtn"
            aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            onClick={onToggleTheme}
            title={isDark ? 'Light mode' : 'Dark mode'}
          >
            {isDark ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
          </button>

          {/* Notification Bell */}
          <div className="relative">
            <button
              className="sw-ibtn relative"
              aria-label="Notifications"
              onClick={() => setNotesOpen((v) => !v)}
            >
              <Bell className="w-5 h-5" />
              {hasAlerts && (
                <span
                  className="absolute top-2 right-2.5 w-2 h-2 rounded-full"
                  style={{ background: '#ea580c' }}
                />
              )}
            </button>

            {notesOpen && (
              <div
                className="sw-card absolute right-0 mt-2 w-[340px] max-w-[92vw] z-40 flex flex-col gap-3.5"
                style={{ boxShadow: '0 18px 50px rgba(15,27,76,0.28)' }}
              >
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-bold" style={{ color: 'var(--head)' }}>
                    Notifications
                  </h2>
                  <button
                    className="sw-ibtn"
                    style={{ width: 32, height: 32 }}
                    aria-label="Close notifications"
                    onClick={() => setNotesOpen(false)}
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {alertItems.length === 0 ? (
                  <p className="sw-muted py-3 text-center">
                    All caught up! No new alerts right now.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {alertItems.map((a, idx) => {
                      const tileStyles =
                        a.tone === 'red'
                          ? { background: 'var(--red-bg)', color: 'var(--red)' }
                          : a.tone === 'amber'
                            ? { background: 'var(--amber-bg)', color: 'var(--amber)' }
                            : a.tone === 'green'
                              ? { background: 'var(--green-bg)', color: 'var(--green)' }
                              : { background: 'var(--tint)', color: 'var(--accent)' };
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => a.action?.()}
                          className="w-full text-left flex items-start gap-3 rounded-xl p-1.5 hover:opacity-90 transition"
                        >
                          <span
                            className="sw-tile"
                            style={{ width: 36, height: 36, ...tileStyles }}
                          >
                            {a.tone === 'indigo' ? (
                              <Sparkles className="w-4 h-4" />
                            ) : a.tone === 'green' ? (
                              <TrendingUp className="w-4 h-4" />
                            ) : (
                              <AlertTriangle className="w-4 h-4" />
                            )}
                          </span>
                          <div className="min-w-0">
                            <p className="font-semibold text-sm">{a.title}</p>
                            <p className="sw-muted text-xs">{a.sub}</p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setNotesOpen(false);
                    onQuickSimulate();
                  }}
                  className="sw-btn pri w-full text-xs"
                  style={{ minHeight: 38 }}
                >
                  <BellRing className="w-3.5 h-3.5" />
                  Simulate New Payment Notification
                </button>
              </div>
            )}
          </div>

          {/* Profile Chip */}
          <button
            aria-label="Profile settings"
            onClick={() => onTabChange('settings')}
            className="flex items-center gap-2.5 pl-1 pr-1 rounded-xl hover:opacity-90 transition"
          >
            <span
              className="sw-tile font-bold text-xs"
              style={{
                width: 38,
                height: 38,
                borderRadius: 99,
                background: 'var(--tint2)',
                color: 'var(--accent2)',
              }}
            >
              {initials}
            </span>
            <span className="hidden lg:block text-left">
              <span className="block font-semibold text-sm leading-tight">
                {user?.name || 'Aarav Sharma'}
              </span>
              <span className="sw-muted block text-xs leading-tight">
                Personal account
              </span>
            </span>
          </button>
        </div>
      </header>

      {/* Mobile Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="w-64 h-full p-4 overflow-y-auto flex flex-col gap-1 shadow-2xl"
            style={{
              background: 'var(--surface)',
              borderRight: '1px solid var(--line)',
            }}
          >
            <div className="flex items-center justify-between pb-3 mb-2 border-b border-[var(--line)]">
              <span className="font-extrabold text-base" style={{ color: 'var(--head)' }}>
                SpendWise
              </span>
              <button
                onClick={() => setMobileNavOpen(false)}
                className="sw-ibtn"
                style={{ width: 32, height: 32 }}
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {renderNavLinks(() => setMobileNavOpen(false))}
          </div>
          <div
            className="flex-1 bg-black/50 backdrop-blur-sm"
            onClick={() => setMobileNavOpen(false)}
          />
        </div>
      )}

      {/* Body Wrapper */}
      <div className="flex flex-1 min-h-0">
        {/* Desktop Sidebar */}
        <nav
          aria-label="Main"
          className="hidden lg:flex w-[232px] flex-none flex-col gap-1 p-4 sticky top-[69px] h-[calc(100vh-69px)] overflow-y-auto"
          style={{
            background: 'var(--surface)',
            borderRight: '1px solid var(--line)',
          }}
        >
          {renderNavLinks()}
        </nav>

        {/* Main Content */}
        <main className="flex-1 min-w-0 p-4 sm:p-7 flex flex-col gap-5 pb-24 lg:pb-8 max-w-[1400px] w-full mx-auto">
          {/* Page Title & Contextual CTA Row */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1
                className="text-2xl font-extrabold tracking-tight"
                style={{ color: 'var(--head)' }}
              >
                {pageTitle}
              </h1>
              <p className="sw-muted mt-1">{monthSub}</p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {(activeTab === 'dashboard' || activeTab === 'transactions') && (
                <>
                  <button className="sw-btn" onClick={onQuickSimulate}>
                    <Sparkles className="w-4 h-4" style={{ color: 'var(--accent)' }} />
                    Simulate Payment
                  </button>
                  <button className="sw-btn pri" onClick={onAddTransaction}>
                    <Plus className="w-[18px] h-[18px]" />
                    Add transaction
                  </button>
                </>
              )}
              {activeTab === 'budgets' && (
                <button className="sw-btn pri" onClick={onOpenBudgetModal}>
                  <Target className="w-[18px] h-[18px]" />
                  Set Monthly Budget
                </button>
              )}
              {activeTab === 'categories' && (
                <button className="sw-btn pri" onClick={onOpenCategoryModal}>
                  <Plus className="w-[18px] h-[18px]" />
                  Add custom category
                </button>
              )}
              {activeTab === 'notifications' && (
                <button className="sw-btn pri" onClick={onQuickSimulate}>
                  <BellRing className="w-[18px] h-[18px]" />
                  Simulate Payment Notification
                </button>
              )}
            </div>
          </div>

          {children}
        </main>
      </div>

      {/* Mobile Bottom Tabbar */}
      <nav
        aria-label="Mobile Navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 flex px-1.5 pt-1.5 pb-2.5"
        style={{
          background: 'var(--surface)',
          borderTop: '1px solid var(--line)',
        }}
      >
        {[
          { id: 'dashboard' as NavTab, label: 'Home', icon: BarChart3 },
          { id: 'transactions' as NavTab, label: 'History', icon: ArrowLeftRight },
          { id: 'notifications' as NavTab, label: 'Detect', icon: ScanLine },
          { id: 'budgets' as NavTab, label: 'Budget', icon: Target },
        ].map((item) => {
          const Icon = item.icon;
          const on = activeTab === item.id && !moreOpen;
          return (
            <button
              key={item.id}
              onClick={() => {
                setMoreOpen(false);
                onTabChange(item.id);
              }}
              className="flex-1 flex flex-col items-center justify-center gap-0.5 min-h-[48px] text-[11px]"
              style={{
                fontWeight: on ? 700 : 500,
                color: on ? 'var(--accent)' : 'var(--muted)',
              }}
            >
              <Icon className="w-5 h-5" />
              <span>{item.label}</span>
            </button>
          );
        })}
        <button
          onClick={() => setMoreOpen((v) => !v)}
          className="flex-1 flex flex-col items-center justify-center gap-0.5 min-h-[48px] text-[11px]"
          style={{
            fontWeight:
              moreOpen || ['analytics', 'categories', 'android', 'settings'].includes(activeTab)
                ? 700
                : 500,
            color:
              moreOpen || ['analytics', 'categories', 'android', 'settings'].includes(activeTab)
                ? 'var(--accent)'
                : 'var(--muted)',
          }}
        >
          <MoreHorizontal className="w-5 h-5" />
          <span>More</span>
        </button>
      </nav>

      {/* Mobile More Popover */}
      {moreOpen && (
        <div
          className="lg:hidden fixed left-3 right-3 bottom-20 z-30 rounded-[18px] p-2.5 flex flex-col gap-1"
          style={{
            background: 'var(--surface)',
            border: '1px solid var(--line)',
            boxShadow: '0 18px 50px rgba(15,27,76,0.35)',
          }}
        >
          {[
            { id: 'categories' as NavTab, label: 'Categories', icon: Shapes },
            { id: 'analytics' as NavTab, label: 'Analytics', icon: TrendingUp },
            { id: 'android' as NavTab, label: 'Android Listener', icon: Smartphone },
            { id: 'settings' as NavTab, label: 'Settings', icon: Settings },
          ].map((item) => {
            const Icon = item.icon;
            const on = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => {
                  onTabChange(item.id);
                  setMoreOpen(false);
                }}
                className="flex items-center gap-3 min-h-[44px] px-3 rounded-xl text-left text-sm"
                style={{
                  background: on ? 'var(--tint)' : 'transparent',
                  color: on ? 'var(--accent2)' : 'var(--soft)',
                  fontWeight: on ? 700 : 500,
                }}
              >
                <Icon className="w-[18px] h-[18px]" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
