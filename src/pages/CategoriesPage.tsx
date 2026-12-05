import { Pencil, Plus, Trash2 } from 'lucide-react';
import type { Category, CurrencyCode, Transaction } from '../types';
import { formatCurrency } from '../utils/format';
import { CategoryIcon, getTileStyle } from '../utils/icons';

interface CategoriesPageProps {
  categories: Category[];
  transactions: Transaction[];
  selectedMonth: string;
  currency: CurrencyCode;
  isDark: boolean;
  onOpenCreate: () => void;
  onOpenEdit: (cat: Category) => void;
  onDeleteCategory: (cat: Category) => Promise<void>;
  onViewCategoryTransactions: (catId: number) => void;
}

export function CategoriesPage({
  categories,
  transactions,
  selectedMonth,
  currency,
  isDark,
  onOpenCreate,
  onOpenEdit,
  onDeleteCategory,
  onViewCategoryTransactions,
}: CategoriesPageProps) {
  const monthExpenses = transactions.filter(
    (t) => t.type === 'expense' && t.date.startsWith(selectedMonth)
  );
  const totalMonthSpent = monthExpenses.reduce((s, t) => s + t.amount, 0);

  return (
    <div
      className="grid gap-[18px]"
      style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 245px), 1fr))' }}
    >
      {categories.map((cat) => {
        const catTxs = monthExpenses.filter((t) => t.categoryId === cat.id);
        const spent = catTxs.reduce((s, t) => s + t.amount, 0);
        const sharePct = totalMonthSpent > 0 ? (spent / totalMonthSpent) * 100 : 0;

        return (
          <div key={cat.id} className="sw-card flex flex-col gap-3.5 justify-between">
            <div className="flex items-center justify-between gap-2">
              <span className="sw-tile" style={getTileStyle(cat.color, isDark)}>
                <CategoryIcon name={cat.icon} className="w-5 h-5" />
              </span>
              <div className="flex items-center gap-1">
                <span className="sw-muted text-xs mr-1">
                  {catTxs.length
                    ? `${catTxs.length} ${catTxs.length === 1 ? 'txn' : 'txns'}`
                    : 'No spend'}
                </span>
                <button
                  onClick={() => onOpenEdit(cat)}
                  className="sw-ibtn"
                  style={{ width: 32, height: 32 }}
                  aria-label={`Edit ${cat.name}`}
                >
                  <Pencil className="w-3.5 h-3.5" />
                </button>
                {!cat.isDefault && (
                  <button
                    onClick={() => onDeleteCategory(cat)}
                    className="sw-ibtn"
                    style={{ width: 32, height: 32, color: 'var(--red)' }}
                    aria-label={`Delete ${cat.name}`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            <div>
              <p className="font-semibold text-sm">{cat.name}</p>
              <p className="text-2xl font-extrabold mt-1">
                {formatCurrency(spent, currency)}
              </p>
            </div>

            <div className="sw-track">
              <div
                style={{
                  width: `${Math.min(100, sharePct)}%`,
                  height: '100%',
                  borderRadius: 99,
                  background: cat.color,
                }}
              />
            </div>

            <button
              className="sw-btn w-full text-xs"
              style={{ minHeight: 38 }}
              onClick={() => onViewCategoryTransactions(cat.id)}
            >
              View transactions
            </button>
          </div>
        );
      })}

      {/* Add Custom Category Dashed Card matching reference UI */}
      <button
        type="button"
        onClick={onOpenCreate}
        className="rounded-[18px] min-h-[210px] flex flex-col items-center justify-center gap-2.5 font-bold transition hover:opacity-90"
        style={{
          border: '2px dashed var(--field)',
          background: 'transparent',
          color: 'var(--accent)',
        }}
      >
        <Plus className="w-6 h-6" />
        <span>Add custom category</span>
      </button>
    </div>
  );
}
