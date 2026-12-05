import { AlertTriangle, Pencil, Receipt, Target, Wallet } from 'lucide-react';
import type { CategoryBudgetItem, CurrencyCode, DashboardSummary } from '../types';
import { formatCurrency, formatMonthHeading } from '../utils/format';
import { CategoryIcon, getTileStyle } from '../utils/icons';

interface BudgetsPageProps {
  summary: DashboardSummary | null;
  currency: CurrencyCode;
  isDark: boolean;
  warningPct: number;
  onEditMonthlyBudget: () => void;
  onEditCategoryBudget: (cb: CategoryBudgetItem) => void;
}

export function BudgetsPage({
  summary,
  currency,
  isDark,
  warningPct,
  onEditMonthlyBudget,
  onEditCategoryBudget,
}: BudgetsPageProps) {
  if (!summary) return null;

  const allocated = summary.categoryBudgets.reduce((s, b) => s + b.limitAmount, 0);
  const monthHeading = formatMonthHeading(summary.month);

  return (
    <div className="flex flex-col gap-5">
      {/* Top 3 Stat Cards matching reference UI */}
      <div
        className="grid gap-4"
        style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))' }}
      >
        <div
          className="sw-card flex flex-col gap-2"
          style={{ background: 'var(--navy)', borderColor: 'var(--navy)', color: '#fff' }}
        >
          <div className="flex items-center justify-between">
            <span className="text-[13px] font-semibold text-indigo-100">
              Monthly budget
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
          <p className="text-[28px] font-extrabold tracking-tight">
            {formatCurrency(summary.totalBudget, currency)}
          </p>
          <p className="text-xs font-semibold text-indigo-200">{monthHeading}</p>
        </div>

        <div className="sw-card flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <span className="text-[13px] font-semibold">Total spent</span>
            <span
              className="sw-tile"
              style={{
                width: 36,
                height: 36,
                background: 'var(--amber-bg)',
                color: 'var(--amber)',
              }}
            >
              <Receipt className="w-[18px] h-[18px]" />
            </span>
          </div>
          <p className="text-[28px] font-extrabold tracking-tight">
            {formatCurrency(summary.totalExpenses, currency)}
          </p>
          <p className="text-xs font-semibold" style={{ color: 'var(--amber)' }}>
            {summary.budgetPercentage.toFixed(0)}% of budget
          </p>
        </div>

        <div className="sw-card flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <span className="text-[13px] font-semibold">Remaining</span>
            <span
              className="sw-tile"
              style={{
                width: 36,
                height: 36,
                background: 'var(--green-bg)',
                color: 'var(--green)',
              }}
            >
              <Wallet className="w-[18px] h-[18px]" />
            </span>
          </div>
          <p className="text-[28px] font-extrabold tracking-tight">
            {formatCurrency(summary.remainingBalance, currency)}
          </p>
          <p
            className="text-xs font-semibold"
            style={{
              color: summary.remainingBalance >= 0 ? 'var(--green)' : 'var(--red)',
            }}
          >
            {summary.remainingBalance >= 0 ? 'Available to spend' : 'Over budget'}
          </p>
        </div>
      </div>

      {/* Overall Progress Card */}
      <section className="sw-card flex flex-col gap-3.5">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2">
            <h2 className="text-base font-bold" style={{ color: 'var(--head)' }}>
              {monthHeading.split(' ')[0]} budget used
            </h2>
            <button
              onClick={onEditMonthlyBudget}
              className="sw-ibtn"
              style={{ width: 32, height: 32 }}
              aria-label="Edit monthly budget"
            >
              <Pencil className="w-3.5 h-3.5" />
            </button>
          </div>
          <span
            className="sw-pill"
            style={
              summary.budgetPercentage >= warningPct
                ? { background: 'var(--amber-bg)', color: 'var(--amber)' }
                : { background: 'var(--tint)', color: 'var(--accent2)' }
            }
          >
            {summary.budgetAlertLevel === 'exceeded'
              ? 'Over budget'
              : `${summary.budgetPercentage.toFixed(0)}% used`}
          </span>
        </div>

        <div className="sw-track" style={{ height: 14 }}>
          <div
            style={{
              width: `${Math.min(100, summary.budgetPercentage)}%`,
              height: '100%',
              borderRadius: 99,
              background:
                summary.budgetPercentage > 100
                  ? '#dc2626'
                  : summary.budgetPercentage >= warningPct
                    ? '#ea580c'
                    : '#4f46e5',
            }}
          />
        </div>

        <div className="flex items-center justify-between flex-wrap gap-2 sw-muted">
          <span>
            {formatCurrency(summary.totalExpenses, currency)} of{' '}
            {formatCurrency(summary.totalBudget, currency)}
          </span>
          <span>{formatCurrency(allocated, currency)} allocated across categories</span>
        </div>

        <div
          className="flex items-center gap-2.5 rounded-xl p-3 text-[13px] font-medium"
          style={{ background: 'var(--amber-bg)', color: 'var(--amber)' }}
        >
          <AlertTriangle className="w-[18px] h-[18px] shrink-0" />
          <span>
            {summary.totalExpenses > 0
              ? `${summary.budgetPercentage.toFixed(0)}% of your monthly budget is used. Alerts trigger automatically at 70%, 90%, and 100%.`
              : 'Nothing spent yet this month.'}
          </span>
        </div>
      </section>

      {/* Category Budgets Grid */}
      <div
        className="grid gap-[18px]"
        style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 300px), 1fr))' }}
      >
        {summary.categoryBudgets.map((b) => {
          const isOver = b.alertLevel === 'exceeded';
          const isNear = b.alertLevel === 'warning' || b.alertLevel === 'high';
          return (
            <div
              key={b.categoryId}
              className="sw-card flex flex-col gap-3.5"
              style={{
                borderColor: isOver
                  ? 'var(--red-line)'
                  : isNear
                    ? 'var(--amber)'
                    : 'var(--line)',
              }}
            >
              <div className="flex items-center gap-3">
                <span className="sw-tile" style={getTileStyle(b.categoryColor, isDark)}>
                  <CategoryIcon name={b.categoryIcon} className="w-[19px] h-[19px]" />
                </span>
                <div className="flex-1 min-w-0">
                  <p className="font-bold truncate">{b.categoryName}</p>
                  <p className="sw-muted text-xs">
                    {formatCurrency(b.spentAmount, currency)} of{' '}
                    {formatCurrency(b.limitAmount, currency)}
                  </p>
                </div>
                <button
                  className="sw-ibtn"
                  aria-label={`Edit ${b.categoryName} budget`}
                  onClick={() => onEditCategoryBudget(b)}
                >
                  <Pencil className="w-4 h-4" />
                </button>
              </div>

              <div className="sw-track">
                <div
                  style={{
                    width: `${Math.min(100, b.percentage)}%`,
                    height: '100%',
                    borderRadius: 99,
                    background: isOver
                      ? '#dc2626'
                      : isNear
                        ? '#ea580c'
                        : '#059669',
                  }}
                />
              </div>

              <div className="flex items-center justify-between gap-2">
                <span
                  className="sw-pill"
                  style={
                    isOver
                      ? { background: 'var(--red-bg)', color: 'var(--red)' }
                      : isNear
                        ? { background: 'var(--amber-bg)', color: 'var(--amber)' }
                        : { background: 'var(--green-bg)', color: 'var(--green)' }
                  }
                >
                  {b.limitAmount > 0
                    ? isOver
                      ? `Over budget · ${b.percentage.toFixed(0)}%`
                      : b.alertLevel === 'high'
                        ? `High spending · ${b.percentage.toFixed(0)}%`
                        : b.alertLevel === 'warning'
                          ? `Near limit · ${b.percentage.toFixed(0)}%`
                          : `On track · ${b.percentage.toFixed(0)}%`
                    : 'No budget set'}
                </span>
                <span className="sw-muted text-xs">
                  {b.limitAmount > 0
                    ? b.remainingAmount >= 0
                      ? `${formatCurrency(b.remainingAmount, currency)} left`
                      : `${formatCurrency(Math.abs(b.remainingAmount), currency)} over`
                    : 'Set limit'}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
