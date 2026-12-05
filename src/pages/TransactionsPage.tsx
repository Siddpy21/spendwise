import { useEffect, useMemo, useState } from 'react';
import { ChevronDown, Download, Pencil, Receipt, Trash2 } from 'lucide-react';
import type { Category, CurrencyCode, Transaction, TransactionType } from '../types';
import { formatCurrency, formatDateShort, PAYMENT_METHODS } from '../utils/format';
import { CategoryIcon, getTileStyle } from '../utils/icons';

interface TransactionsPageProps {
  transactions: Transaction[];
  categories: Category[];
  currency: CurrencyCode;
  isDark: boolean;
  globalSearch: string;
  initialCategoryFilter?: string;
  onAddTransaction: (defaultType: TransactionType) => void;
  onEditTransaction: (tx: Transaction) => void;
  onRequestDelete: (tx: Transaction) => void;
}

export function TransactionsPage({
  transactions,
  categories,
  currency,
  isDark,
  globalSearch,
  initialCategoryFilter = 'ALL',
  onAddTransaction,
  onEditTransaction,
  onRequestDelete,
}: TransactionsPageProps) {
  const [search, setSearch] = useState(globalSearch);
  const [typeFilter, setTypeFilter] = useState<'all' | TransactionType>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>(initialCategoryFilter);
  const [methodFilter, setMethodFilter] = useState<string>('ALL');
  const [dateRange, setDateRange] = useState<'all' | 'today' | '7d' | 'custom'>('all');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [catMenuOpen, setCatMenuOpen] = useState(false);

  useEffect(() => {
    setSearch(globalSearch);
  }, [globalSearch]);

  useEffect(() => {
    if (initialCategoryFilter) {
      setCategoryFilter(initialCategoryFilter);
    }
  }, [initialCategoryFilter]);

  const todayStr = new Date().toISOString().slice(0, 10);
  const sevenDaysAgoStr = new Date(Date.now() - 6 * 86400000).toISOString().slice(0, 10);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return transactions.filter((tx) => {
      if (typeFilter !== 'all' && tx.type !== typeFilter) return false;
      if (categoryFilter !== 'ALL' && String(tx.categoryId) !== categoryFilter) {
        return false;
      }
      if (methodFilter !== 'ALL' && tx.paymentMethod !== methodFilter) return false;
      if (dateRange === 'today' && tx.date !== todayStr) return false;
      if (dateRange === '7d' && tx.date < sevenDaysAgoStr) return false;
      if (dateRange === 'custom') {
        if (startDate && tx.date < startDate) return false;
        if (endDate && tx.date > endDate) return false;
      }
      if (q) {
        const matches =
          tx.title.toLowerCase().includes(q) ||
          tx.categoryName.toLowerCase().includes(q) ||
          tx.notes.toLowerCase().includes(q) ||
          tx.paymentMethod.toLowerCase().includes(q);
        if (!matches) return false;
      }
      return true;
    });
  }, [
    transactions,
    search,
    typeFilter,
    categoryFilter,
    methodFilter,
    dateRange,
    startDate,
    endDate,
    todayStr,
    sevenDaysAgoStr,
  ]);

  const totals = useMemo(() => {
    const income = filtered
      .filter((t) => t.type === 'income')
      .reduce((s, t) => s + t.amount, 0);
    const expense = filtered
      .filter((t) => t.type === 'expense')
      .reduce((s, t) => s + t.amount, 0);
    return { income, expense };
  }, [filtered]);

  const selectedCategoryName =
    categoryFilter === 'ALL'
      ? 'All categories'
      : categories.find((c) => String(c.id) === categoryFilter)?.name || 'All categories';

  const clearFilters = () => {
    setSearch('');
    setTypeFilter('all');
    setCategoryFilter('ALL');
    setMethodFilter('ALL');
    setDateRange('all');
    setStartDate('');
    setEndDate('');
    setCatMenuOpen(false);
  };

  const handleExportCsv = () => {
    const headers = [
      'ID',
      'Merchant/Title',
      'Type',
      'Amount',
      'Date',
      'Category',
      'Payment Method',
      'Source',
      'Notes',
    ];
    const rows = filtered.map((t) => [
      t.id,
      `"${t.title.replace(/"/g, '""')}"`,
      t.type,
      t.amount,
      t.date,
      `"${t.categoryName.replace(/"/g, '""')}"`,
      `"${t.paymentMethod}"`,
      `"${t.sourceApp}"`,
      `"${(t.notes || '').replace(/"/g, '""')}"`,
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'spendwise-transactions.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <section className="sw-card flex flex-col gap-4">
      {/* Top Row: Segmented Tabs + Search + Export */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="group"
          aria-label="Transaction type"
          className="flex rounded-[14px] p-1 gap-1"
          style={{ background: 'var(--subtle)' }}
        >
          {(
            [
              ['all', 'All'],
              ['income', 'Income'],
              ['expense', 'Expenses'],
            ] as const
          ).map(([val, label]) => {
            const active = typeFilter === val;
            return (
              <button
                key={val}
                type="button"
                onClick={() => setTypeFilter(val)}
                className="min-h-[40px] px-4 rounded-[10px] text-sm font-semibold transition"
                style={{
                  background: active ? 'var(--navy)' : 'transparent',
                  color: active ? '#fff' : 'var(--soft)',
                }}
              >
                {label}
              </button>
            );
          })}
        </div>

        <input
          className="sw-field flex-1 min-w-[200px] sm:max-w-[300px]"
          aria-label="Search transactions"
          placeholder="Search merchant or category"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />

        <button className="sw-btn text-xs" onClick={handleExportCsv}>
          <Download className="w-4 h-4" />
          Export CSV
        </button>
      </div>

      {/* Filters Row */}
      <div
        className="grid gap-3"
        style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))' }}
      >
        <label className="flex flex-col gap-1.5 text-[13px] font-semibold">
          Date
          <select
            className="sw-field"
            value={dateRange}
            onChange={(e) =>
              setDateRange(e.target.value as 'all' | 'today' | '7d' | 'custom')
            }
          >
            <option value="all">All dates</option>
            <option value="today">Today</option>
            <option value="7d">Last 7 days</option>
            <option value="custom">Custom range</option>
          </select>
        </label>

        {/* Custom Category Dropdown matching reference UI */}
        <div className="flex flex-col gap-1.5 text-[13px] font-semibold relative">
          <span>Category</span>
          <button
            type="button"
            className="sw-field flex items-center justify-between text-left font-medium"
            onClick={() => setCatMenuOpen((v) => !v)}
          >
            <span className="truncate">{selectedCategoryName}</span>
            <ChevronDown className="w-4 h-4 shrink-0" />
          </button>

          {catMenuOpen && (
            <div
              className="absolute top-[70px] left-0 min-w-[220px] z-20 rounded-[14px] p-1.5 flex flex-col"
              style={{
                background: 'var(--surface)',
                border: '1px solid var(--line)',
                boxShadow: '0 18px 44px rgba(15,27,76,0.28)',
              }}
            >
              <button
                type="button"
                onClick={() => {
                  setCategoryFilter('ALL');
                  setCatMenuOpen(false);
                }}
                className="flex items-center gap-2.5 min-h-[38px] px-2.5 rounded-[9px] text-left text-sm"
                style={{
                  background: categoryFilter === 'ALL' ? 'var(--tint)' : 'transparent',
                  fontWeight: categoryFilter === 'ALL' ? 700 : 500,
                }}
              >
                <span className="w-2.5 h-2.5 rounded-[4px] bg-indigo-500" />
                All categories
              </button>
              {categories.map((c) => {
                const active = categoryFilter === String(c.id);
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      setCategoryFilter(String(c.id));
                      setCatMenuOpen(false);
                    }}
                    className="flex items-center gap-2.5 min-h-[38px] px-2.5 rounded-[9px] text-left text-sm"
                    style={{
                      background: active ? 'var(--tint)' : 'transparent',
                      fontWeight: active ? 700 : 500,
                    }}
                  >
                    <span
                      className="w-2.5 h-2.5 rounded-[4px]"
                      style={{ background: c.color }}
                    />
                    {c.name}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <label className="flex flex-col gap-1.5 text-[13px] font-semibold">
          Payment method
          <select
            className="sw-field"
            value={methodFilter}
            onChange={(e) => setMethodFilter(e.target.value)}
          >
            <option value="ALL">All methods</option>
            {PAYMENT_METHODS.map((pm) => (
              <option key={pm} value={pm}>
                {pm}
              </option>
            ))}
          </select>
        </label>

        {dateRange === 'custom' && (
          <>
            <label className="flex flex-col gap-1.5 text-[13px] font-semibold">
              From
              <input
                type="date"
                className="sw-field"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
              />
            </label>
            <label className="flex flex-col gap-1.5 text-[13px] font-semibold">
              To
              <input
                type="date"
                className="sw-field"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
              />
            </label>
          </>
        )}

        <div className="flex flex-col gap-1.5 text-[13px] font-semibold">
          <span>&nbsp;</span>
          <button type="button" className="sw-btn" onClick={clearFilters}>
            Clear filters
          </button>
        </div>
      </div>

      {/* Summary Line */}
      <p className="sw-muted">
        {filtered.length} transactions · In {formatCurrency(totals.income, currency)} · Out{' '}
        {formatCurrency(totals.expense, currency)}
      </p>

      {/* Rows */}
      {filtered.length === 0 ? (
        <div className="flex flex-col items-center gap-3 py-14 text-center">
          <span
            className="sw-tile"
            style={{
              width: 72,
              height: 72,
              borderRadius: 24,
              background: 'var(--tint)',
              color: 'var(--accent)',
            }}
          >
            <Receipt className="w-8 h-8" />
          </span>
          <h3 className="text-lg font-bold">No transactions found</h3>
          <p className="sw-muted">Try different filters, or add a new transaction.</p>
          <div className="flex gap-2.5 mt-1">
            <button className="sw-btn" onClick={clearFilters}>
              Clear filters
            </button>
            <button className="sw-btn pri" onClick={() => onAddTransaction('expense')}>
              Add transaction
            </button>
          </div>
        </div>
      ) : (
        <div>
          {filtered.map((t) => (
            <div
              key={t.id}
              className="flex items-center gap-3 py-2.5"
              style={{ borderTop: '1px solid var(--line2)' }}
            >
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

              <div className="flex-[2] min-w-0">
                <p className="font-semibold text-sm truncate">{t.title}</p>
                <p className="sw-muted text-xs truncate">
                  {t.type === 'income' ? 'Money in' : 'Money out'} · {t.sourceApp}
                </p>
              </div>

              <span className="hidden md:block flex-1 text-[13px] truncate">
                {t.categoryName}
              </span>
              <span className="hidden md:block flex-1 text-[13px] truncate">
                {t.paymentMethod}
              </span>
              <span className="hidden sm:block sw-muted flex-1 whitespace-nowrap">
                {formatDateShort(t.date)}
              </span>

              <span
                className="font-bold text-sm whitespace-nowrap text-right min-w-[90px]"
                style={{
                  color: t.type === 'income' ? 'var(--green)' : 'var(--text)',
                }}
              >
                {t.type === 'income' ? '+' : '−'}
                {formatCurrency(t.amount, currency)}
              </span>

              <div className="flex items-center shrink-0">
                <button
                  className="sw-ibtn"
                  aria-label={`Edit ${t.title}`}
                  onClick={() => onEditTransaction(t)}
                >
                  <Pencil className="w-4 h-4" />
                </button>
                <button
                  className="sw-ibtn"
                  aria-label={`Delete ${t.title}`}
                  style={{ color: 'var(--red)' }}
                  onClick={() => onRequestDelete(t)}
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
