import {
  AlertTriangle,
  PiggyBank,
  Target,
  TrendingDown,
  Wallet,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type {
  CurrencyCode,
  DashboardSummary,
  NavTab,
  NotificationRecord,
  Transaction,
} from '../types';
import { formatCurrency, formatDateShort, formatMonthHeading } from '../utils/format';
import { CategoryIcon, getTileStyle } from '../utils/icons';

interface DashboardPageProps {
  summary: DashboardSummary | null;
  currency: CurrencyCode;
  isDark: boolean;
  warningPct: number;
  highPct: number;
  pendingNotifications: NotificationRecord[];
  onOpenPendingNotification: (rec: NotificationRecord) => void;
  onNavigate: (tab: NavTab) => void;
  onEditTransaction: (tx: Transaction) => void;
  onDeleteTransaction: (id: number) => Promise<void>;
  onSimulateSample: () => void;
}

export function DashboardPage({
  summary,
  currency,
  isDark,
  warningPct,
  highPct,
  pendingNotifications,
  onOpenPendingNotification,
  onNavigate,
}: DashboardPageProps) {
  if (!summary) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 animate-pulse">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="sw-card h-32" />
        ))}
      </div>
    );
  }

  const axisColor = isDark ? '#a3acc8' : '#566079';
  const gridColor = isDark ? '#232a44' : '#edeff7';
  const tooltipStyle = {
    backgroundColor: isDark ? '#141a2e' : '#ffffff',
    borderColor: isDark ? '#262e4a' : '#e6e9f2',
    borderRadius: '12px',
    color: isDark ? '#e8ebf7' : '#141a33',
    fontSize: '12px',
  };

  const monthHeading = formatMonthHeading(summary.month);

  return (
    <div className="flex flex-col gap-5">
      {/* Pending Uncategorized Payment Banner (if external/Android notification arrived) */}
      {pendingNotifications.length > 0 && (
        <div
          className="sw-card flex flex-wrap items-center justify-between gap-3"
          style={{
            borderColor: '#4f46e5',
            background: 'var(--tint)',
          }}
        >
          <div className="flex items-center gap-3">
            <span
              className="sw-tile text-white"
              style={{ background: '#4f46e5' }}
            >
              <AlertTriangle className="w-5 h-5" />
            </span>
            <div>
              <p className="font-bold text-sm" style={{ color: 'var(--head)' }}>
                {pendingNotifications.length} uncategorized payment notification
                {pendingNotifications.length > 1 ? 's' : ''} detected!
              </p>
              <p className="sw-muted text-xs">
                Latest: {pendingNotifications[0].sourceApp} —{' '}
                {formatCurrency(pendingNotifications[0].parsedAmount, currency)} to{' '}
                {pendingNotifications[0].parsedMerchant}
              </p>
            </div>
          </div>
          <button
            onClick={() => onOpenPendingNotification(pendingNotifications[0])}
            className="sw-btn pri text-xs"
            style={{ minHeight: 38 }}
          >
            Categorize Now
          </button>
        </div>
      )}

      {/* Budget Alert Banner */}
      {summary.budgetAlertLevel !== 'ok' && (
        <div
          className="sw-card flex flex-wrap items-center justify-between gap-3"
          style={{
            background:
              summary.budgetAlertLevel === 'exceeded'
                ? 'var(--red-bg)'
                : 'var(--amber-bg)',
            borderColor:
              summary.budgetAlertLevel === 'exceeded'
                ? 'var(--red-line)'
                : 'var(--amber)',
            color:
              summary.budgetAlertLevel === 'exceeded' ? 'var(--red)' : 'var(--amber)',
          }}
        >
          <div className="flex items-center gap-3">
            <AlertTriangle className="w-5 h-5 shrink-0" />
            <div>
              <p className="font-bold text-sm">
                {summary.budgetAlertLevel === 'exceeded'
                  ? `Monthly budget exceeded (${summary.budgetPercentage.toFixed(1)}% used)`
                  : summary.budgetAlertLevel === 'high'
                    ? `High spending alert: ${summary.budgetPercentage.toFixed(1)}% of monthly budget used`
                    : `Budget warning (${warningPct}%+): ${summary.budgetPercentage.toFixed(1)}% used`}
              </p>
              <p className="text-xs opacity-90">
                Spent {formatCurrency(summary.totalExpenses, currency)} of{' '}
                {formatCurrency(summary.totalBudget, currency)} (thresholds:{' '}
                {warningPct}% / {highPct}% / 100%).
              </p>
            </div>
          </div>
          <button
            onClick={() => onNavigate('budgets')}
            className="sw-btn text-xs"
            style={{ minHeight: 38 }}
          >
            Review Budget
          </button>
        </div>
      )}

      {/* Top 4 KPI Stat Cards matching reference UI */}
      <div
        className="grid gap-4"
        style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))' }}
      >
        {/* Card 1: Navy Highlight Card */}
        <div
          className="sw-card flex flex-col gap-2"
          style={{ background: 'var(--navy)', borderColor: 'var(--navy)', color: '#fff' }}
        >
          <div className="flex items-center justify-between">
            <span className="text-[13px] font-semibold text-indigo-100">
              Total monthly budget
            </span>
            <span
              className="sw-tile"
              style={{
                width: 36,
                height: 36,
                background: '#312e81',
                color: '#e0e7ff',
              }}
            >
              <Target className="w-[18px] h-[18px]" />
            </span>
          </div>
          <p className="text-[26px] sm:text-[28px] font-extrabold tracking-tight">
            {formatCurrency(summary.totalBudget, currency)}
          </p>
          <p className="text-xs font-semibold text-indigo-200">{monthHeading}</p>
        </div>

        {/* Card 2: Total Expenses */}
        <div className="sw-card flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <span className="text-[13px] font-semibold">Total expenses</span>
            <span
              className="sw-tile"
              style={{
                width: 36,
                height: 36,
                background: 'var(--amber-bg)',
                color: 'var(--amber)',
              }}
            >
              <TrendingDown className="w-[18px] h-[18px]" />
            </span>
          </div>
          <p className="text-[26px] sm:text-[28px] font-extrabold tracking-tight">
            {formatCurrency(summary.totalExpenses, currency)}
          </p>
          <p className="text-xs font-semibold" style={{ color: 'var(--amber)' }}>
            {summary.budgetPercentage.toFixed(0)}% of budget used
          </p>
        </div>

        {/* Card 3: Remaining Balance */}
        <div className="sw-card flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <span className="text-[13px] font-semibold">Remaining balance</span>
            <span
              className="sw-tile"
              style={{
                width: 36,
                height: 36,
                background: 'var(--tint)',
                color: 'var(--accent)',
              }}
            >
              <Wallet className="w-[18px] h-[18px]" />
            </span>
          </div>
          <p
            className="text-[26px] sm:text-[28px] font-extrabold tracking-tight"
            style={{
              color: summary.remainingBalance < 0 ? 'var(--red)' : 'var(--text)',
            }}
          >
            {formatCurrency(summary.remainingBalance, currency)}
          </p>
          <p className="text-xs font-semibold" style={{ color: 'var(--muted)' }}>
            {summary.remainingBalance >= 0
              ? 'Within monthly limit'
              : 'Over monthly limit'}
          </p>
        </div>

        {/* Card 4: Total Savings */}
        <div className="sw-card flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <span className="text-[13px] font-semibold">Total savings</span>
            <span
              className="sw-tile"
              style={{
                width: 36,
                height: 36,
                background: 'var(--green-bg)',
                color: 'var(--green)',
              }}
            >
              <PiggyBank className="w-[18px] h-[18px]" />
            </span>
          </div>
          <p className="text-[26px] sm:text-[28px] font-extrabold tracking-tight">
            {formatCurrency(summary.totalSavings, currency)}
          </p>
          <p className="text-xs font-semibold" style={{ color: 'var(--green)' }}>
            Income {formatCurrency(summary.totalIncome, currency)}
          </p>
        </div>
      </div>

      {/* 2x2 Main Charts & Recent Transactions Grid matching reference UI */}
      <div
        className="grid gap-[18px]"
        style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 440px), 1fr))' }}
      >
        {/* 1. Monthly Spending Area Chart */}
        <section className="sw-card flex flex-col gap-3.5">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <h2 className="text-base font-bold" style={{ color: 'var(--head)' }}>
              Monthly spending
            </h2>
            <span className="sw-muted">{monthHeading} daily trend</span>
          </div>
          <div className="h-[195px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={summary.dailyExpenses}>
                <defs>
                  <linearGradient id="swAreaFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#4f46e5" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#4f46e5" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis dataKey="day" tick={{ fontSize: 11, fill: axisColor }} />
                <YAxis tick={{ fontSize: 11, fill: axisColor }} width={48} />
                <Tooltip
                  formatter={(value: number) => [
                    formatCurrency(value, currency),
                    'Expenses',
                  ]}
                  labelFormatter={(label) => `Day ${label}`}
                  contentStyle={tooltipStyle}
                />
                <Area
                  type="monotone"
                  dataKey="expenses"
                  stroke="#4f46e5"
                  strokeWidth={2.8}
                  fill="url(#swAreaFill)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          <div className="grid grid-cols-6 text-center pt-1">
            {summary.incomeVsExpense.map((m) => (
              <div key={m.month}>
                <p className="sw-muted text-xs">{m.label.split(' ')[0]}</p>
                <p className="text-xs font-bold mt-0.5">
                  {formatCurrency(m.expense, currency)}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* 2. Spending by Category Donut */}
        <section className="sw-card flex flex-col gap-3.5">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold" style={{ color: 'var(--head)' }}>
              Spending by category
            </h2>
            <button
              onClick={() => onNavigate('categories')}
              className="text-xs font-semibold"
              style={{ color: 'var(--accent)' }}
            >
              Manage
            </button>
          </div>
          {summary.categoryBreakdown.length === 0 ? (
            <div className="flex-1 flex items-center justify-center py-12 sw-muted">
              No expenses recorded this month yet.
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-center gap-6 my-auto">
              <div className="relative w-[170px] h-[170px] shrink-0">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={summary.categoryBreakdown}
                      dataKey="amount"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={54}
                      outerRadius={78}
                      paddingAngle={2}
                      stroke="none"
                    >
                      {summary.categoryBreakdown.map((entry, idx) => (
                        <Cell key={idx} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(v: number) => formatCurrency(v, currency)}
                      contentStyle={tooltipStyle}
                    />
                  </PieChart>
                </ResponsiveContainer>
                <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                  <span
                    className="text-base font-extrabold"
                    style={{ color: 'var(--head)' }}
                  >
                    {formatCurrency(summary.totalExpenses, currency)}
                  </span>
                  <span className="sw-muted text-[11px]">spent</span>
                </div>
              </div>

              <div className="flex-1 min-w-[170px] flex flex-col gap-2.5">
                {summary.categoryBreakdown.slice(0, 6).map((c) => (
                  <div
                    key={c.name}
                    className="flex items-center gap-2 text-[13px]"
                  >
                    <span
                      className="w-2.5 h-2.5 rounded-[4px] shrink-0"
                      style={{ background: c.color }}
                    />
                    <span className="flex-1 truncate">{c.name}</span>
                    <span className="font-bold">{c.percentage.toFixed(0)}%</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* 3. Income vs Expenses */}
        <section className="sw-card flex flex-col gap-3.5">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <h2 className="text-base font-bold" style={{ color: 'var(--head)' }}>
              Income vs expenses
            </h2>
            <div className="flex items-center gap-4 sw-muted text-xs">
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-[3px] bg-[#047857]" />
                Income
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-[3px] bg-[#4f46e5]" />
                Expenses
              </span>
            </div>
          </div>
          <div className="h-[205px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={summary.incomeVsExpense} barGap={6}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: axisColor }} />
                <YAxis tick={{ fontSize: 11, fill: axisColor }} width={52} />
                <Tooltip
                  formatter={(v: number, name: string) => [
                    formatCurrency(v, currency),
                    name === 'income' ? 'Income' : 'Expenses',
                  ]}
                  contentStyle={tooltipStyle}
                />
                <Bar dataKey="income" fill="#047857" radius={[6, 6, 0, 0]} />
                <Bar dataKey="expense" fill="#4f46e5" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* 4. Recent Transactions */}
        <section className="sw-card flex flex-col gap-3.5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-bold" style={{ color: 'var(--head)' }}>
              Recent transactions
            </h2>
            <button
              className="sw-btn text-xs"
              style={{ minHeight: 36, padding: '0 14px' }}
              onClick={() => onNavigate('transactions')}
            >
              View all
            </button>
          </div>

          {summary.recentTransactions.length === 0 ? (
            <p className="sw-muted text-center py-8">
              No transactions yet. Add one or simulate a payment notification.
            </p>
          ) : (
            <div className="flex flex-col gap-3">
              {summary.recentTransactions.slice(0, 5).map((t) => (
                <div key={t.id} className="flex items-center gap-3">
                  <span
                    className="sw-tile"
                    style={getTileStyle(
                      t.type === 'income' ? '#047857' : t.categoryColor,
                      isDark
                    )}
                  >
                    <CategoryIcon
                      name={t.type === 'income' ? 'PiggyBank' : t.categoryIcon}
                      className="w-[18px] h-[18px]"
                    />
                  </span>
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-sm truncate">{t.title}</p>
                    <p className="sw-muted text-xs truncate">
                      {t.categoryName} · {formatDateShort(t.date)}
                    </p>
                  </div>
                  <span
                    className="font-bold text-sm whitespace-nowrap"
                    style={{
                      color: t.type === 'income' ? 'var(--green)' : 'var(--text)',
                    }}
                  >
                    {t.type === 'income' ? '+' : '−'}
                    {formatCurrency(t.amount, currency)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Monthly Budget Progress Card */}
      <section className="sw-card flex flex-col gap-3">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div>
            <h2 className="text-base font-bold" style={{ color: 'var(--head)' }}>
              Monthly budget progress
            </h2>
            <p className="sw-muted text-xs">
              {formatCurrency(summary.totalExpenses, currency)} spent of{' '}
              {formatCurrency(summary.totalBudget, currency)}
            </p>
          </div>
          <span
            className="sw-pill"
            style={
              summary.budgetAlertLevel === 'exceeded'
                ? { background: 'var(--red-bg)', color: 'var(--red)' }
                : summary.budgetAlertLevel === 'high' ||
                    summary.budgetAlertLevel === 'warning'
                  ? { background: 'var(--amber-bg)', color: 'var(--amber)' }
                  : { background: 'var(--tint)', color: 'var(--accent2)' }
            }
          >
            {summary.budgetPercentage.toFixed(0)}% used
          </span>
        </div>
        <div className="sw-track" style={{ height: 12 }}>
          <div
            style={{
              width: `${Math.min(100, summary.budgetPercentage)}%`,
              height: '100%',
              borderRadius: 99,
              background:
                summary.budgetAlertLevel === 'exceeded'
                  ? '#dc2626'
                  : summary.budgetAlertLevel === 'high' ||
                      summary.budgetAlertLevel === 'warning'
                    ? '#ea580c'
                    : '#4f46e5',
              transition: 'width 0.4s ease',
            }}
          />
        </div>
      </section>
    </div>
  );
}
