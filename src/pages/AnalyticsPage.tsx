import {
  BarChart3,
  Calendar,
  Receipt,
  TrendingUp,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { AnalyticsSummary, CurrencyCode } from '../types';
import { formatCurrency, formatMonthHeading } from '../utils/format';

interface AnalyticsPageProps {
  analytics: AnalyticsSummary | null;
  currency: CurrencyCode;
  isDark: boolean;
}

export function AnalyticsPage({ analytics, currency, isDark }: AnalyticsPageProps) {
  if (!analytics) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 animate-pulse">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="sw-card h-28" />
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

  const latestWeek = analytics.weeklySpending.reduce((s, w) => s + w.amount, 0);
  const topCat = analytics.highestSpendingCategory;
  const maxWeekly = Math.max(...analytics.weeklySpending.map((w) => w.amount), 1);
  const maxCat = Math.max(...analytics.categoryExpenses.map((c) => c.amount), 1);
  const maxCompare = Math.max(
    analytics.currentMonthTotal,
    analytics.previousMonthTotal,
    1
  );

  return (
    <div className="flex flex-col gap-5">
      {/* Top 4 Insight Stat Cards */}
      <div
        className="grid gap-4"
        style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))' }}
      >
        <div className="sw-card flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <span className="text-[13px] font-semibold">This month</span>
            <span
              className="sw-tile"
              style={{
                width: 36,
                height: 36,
                background: 'var(--tint)',
                color: 'var(--accent)',
              }}
            >
              <Receipt className="w-[18px] h-[18px]" />
            </span>
          </div>
          <p className="text-[26px] font-extrabold tracking-tight">
            {formatCurrency(analytics.currentMonthTotal, currency)}
          </p>
          <p className="sw-muted text-xs">{formatMonthHeading(analytics.month)}</p>
        </div>

        <div className="sw-card flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <span className="text-[13px] font-semibold">Previous month delta</span>
            <span
              className="sw-tile"
              style={{
                width: 36,
                height: 36,
                background: 'var(--tint)',
                color: 'var(--accent)',
              }}
            >
              <Calendar className="w-[18px] h-[18px]" />
            </span>
          </div>
          <p
            className="text-[26px] font-extrabold tracking-tight"
            style={{
              color:
                analytics.monthOverMonthDeltaPct > 0 ? 'var(--amber)' : 'var(--green)',
            }}
          >
            {analytics.monthOverMonthDeltaPct > 0 ? '+' : ''}
            {analytics.monthOverMonthDeltaPct}%
          </p>
          <p className="sw-muted text-xs">
            vs {formatCurrency(analytics.previousMonthTotal, currency)} in{' '}
            {formatMonthHeading(analytics.previousMonth).split(' ')[0]}
          </p>
        </div>

        <div className="sw-card flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <span className="text-[13px] font-semibold">Highest category</span>
            <span
              className="sw-tile"
              style={{
                width: 36,
                height: 36,
                background: 'var(--amber-bg)',
                color: 'var(--amber)',
              }}
            >
              <TrendingUp className="w-[18px] h-[18px]" />
            </span>
          </div>
          <p className="text-[22px] font-extrabold tracking-tight truncate">
            {topCat ? topCat.name : 'None yet'}
          </p>
          <p className="text-xs font-semibold" style={{ color: 'var(--amber)' }}>
            {topCat
              ? `${formatCurrency(topCat.amount, currency)} · ${topCat.percentage.toFixed(
                  0
                )}% of spend`
              : 'No expenses recorded'}
          </p>
        </div>

        <div className="sw-card flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <span className="text-[13px] font-semibold">Average daily spend</span>
            <span
              className="sw-tile"
              style={{
                width: 36,
                height: 36,
                background: 'var(--tint)',
                color: 'var(--accent)',
              }}
            >
              <BarChart3 className="w-[18px] h-[18px]" />
            </span>
          </div>
          <p className="text-[26px] font-extrabold tracking-tight">
            {formatCurrency(analytics.averageDailySpending, currency)}
          </p>
          <p className="sw-muted text-xs">
            Weekly total: {formatCurrency(latestWeek, currency)}
          </p>
        </div>
      </div>

      {/* 2x2 Charts & Comparison Grid */}
      <div
        className="grid gap-[18px]"
        style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 440px), 1fr))' }}
      >
        {/* 1. Weekly Expenses */}
        <section className="sw-card flex flex-col gap-3.5">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold" style={{ color: 'var(--head)' }}>
              Weekly expenses
            </h2>
            <span className="sw-muted">{formatMonthHeading(analytics.month)}</span>
          </div>
          <div className="h-[220px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics.weeklySpending}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: axisColor }} />
                <YAxis tick={{ fontSize: 11, fill: axisColor }} width={48} />
                <Tooltip
                  formatter={(v: number) => [formatCurrency(v, currency), 'Spent']}
                  contentStyle={tooltipStyle}
                />
                <Bar dataKey="amount" radius={[8, 8, 4, 4]}>
                  {analytics.weeklySpending.map((entry, idx) => (
                    <Cell
                      key={idx}
                      fill={entry.amount === maxWeekly && entry.amount > 0 ? '#ea580c' : '#4f46e5'}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* 2. Monthly Expenses (Last 6 months) */}
        <section className="sw-card flex flex-col gap-3.5">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold" style={{ color: 'var(--head)' }}>
              Monthly expenses
            </h2>
            <span className="sw-muted">Last 6 months</span>
          </div>
          <div className="h-[220px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics.monthlySpending}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: axisColor }} />
                <YAxis tick={{ fontSize: 11, fill: axisColor }} width={52} />
                <Tooltip
                  formatter={(v: number) => [formatCurrency(v, currency), 'Expenses']}
                  contentStyle={tooltipStyle}
                />
                <Bar dataKey="expenses" radius={[8, 8, 4, 4]}>
                  {analytics.monthlySpending.map((_, idx) => (
                    <Cell
                      key={idx}
                      fill={
                        idx === analytics.monthlySpending.length - 1
                          ? '#4f46e5'
                          : isDark
                            ? '#3a4466'
                            : '#c3c9f5'
                      }
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* 3. Category-wise Spending */}
        <section className="sw-card flex flex-col gap-3.5">
          <h2 className="text-base font-bold" style={{ color: 'var(--head)' }}>
            Category-wise spending
          </h2>
          {analytics.categoryExpenses.length === 0 ? (
            <p className="sw-muted py-10 text-center">No expenses this month.</p>
          ) : (
            <div className="space-y-3">
              {analytics.categoryExpenses.map((c) => (
                <div key={c.name} className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between text-[13px]">
                    <span>{c.name}</span>
                    <span className="font-bold">
                      {formatCurrency(c.amount, currency)} · {c.percentage.toFixed(0)}%
                    </span>
                  </div>
                  <div className="sw-track">
                    <div
                      style={{
                        width: `${Math.min(100, (c.amount / maxCat) * 100)}%`,
                        height: '100%',
                        borderRadius: 99,
                        background: c.color,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* 4. Current vs Previous Month Comparison & Payment Methods */}
        <section className="sw-card flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold" style={{ color: 'var(--head)' }}>
              {formatMonthHeading(analytics.month).split(' ')[0]} vs{' '}
              {formatMonthHeading(analytics.previousMonth).split(' ')[0]}
            </h2>
            <span className="sw-muted text-xs">Month-over-month</span>
          </div>

          <div className="space-y-2">
            <div className="flex justify-between text-xs font-semibold">
              <span>{formatMonthHeading(analytics.month)}</span>
              <span>{formatCurrency(analytics.currentMonthTotal, currency)}</span>
            </div>
            <div className="sw-track">
              <div
                style={{
                  width: `${Math.min(100, (analytics.currentMonthTotal / maxCompare) * 100)}%`,
                  height: '100%',
                  borderRadius: 99,
                  background: '#4f46e5',
                }}
              />
            </div>

            <div className="flex justify-between text-xs font-semibold pt-2">
              <span>{formatMonthHeading(analytics.previousMonth)}</span>
              <span>{formatCurrency(analytics.previousMonthTotal, currency)}</span>
            </div>
            <div className="sw-track" style={{ height: 6 }}>
              <div
                style={{
                  width: `${Math.min(100, (analytics.previousMonthTotal / maxCompare) * 100)}%`,
                  height: '100%',
                  borderRadius: 99,
                  background: '#a5acc4',
                }}
              />
            </div>
          </div>

          <div className="pt-2 border-t border-[var(--line2)] space-y-2.5">
            <p className="text-xs font-bold uppercase tracking-wider sw-muted">
              By Payment Method
            </p>
            {analytics.paymentMethodBreakdown.length === 0 ? (
              <p className="sw-muted text-xs">No payment methods recorded.</p>
            ) : (
              analytics.paymentMethodBreakdown.map((pm) => (
                <div key={pm.method} className="flex items-center justify-between text-xs">
                  <span className="font-semibold">
                    {pm.method} ({pm.count})
                  </span>
                  <span className="font-bold">
                    {formatCurrency(pm.amount, currency)}
                  </span>
                </div>
              ))
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
