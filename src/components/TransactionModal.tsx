import { useEffect, useState } from 'react';
import { Receipt, X } from 'lucide-react';
import type { Category, Transaction, TransactionType } from '../types';
import { PAYMENT_METHODS } from '../utils/format';

interface TransactionModalProps {
  isOpen: boolean;
  editingTransaction: Transaction | null;
  defaultType?: TransactionType;
  categories: Category[];
  onSave: (payload: {
    id?: number;
    title: string;
    amount: number;
    date: string;
    categoryId: number | null;
    paymentMethod: string;
    type: TransactionType;
    notes: string;
  }) => Promise<void>;
  onClose: () => void;
}

export function TransactionModal({
  isOpen,
  editingTransaction,
  defaultType = 'expense',
  categories,
  onSave,
  onClose,
}: TransactionModalProps) {
  const [type, setType] = useState<TransactionType>(defaultType);
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [categoryId, setCategoryId] = useState<number | null>(null);
  const [paymentMethod, setPaymentMethod] = useState('UPI');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setError('');
    if (editingTransaction) {
      setType(editingTransaction.type);
      setTitle(editingTransaction.title);
      setAmount(String(editingTransaction.amount));
      setDate(editingTransaction.date);
      setCategoryId(editingTransaction.categoryId ?? categories[0]?.id ?? null);
      setPaymentMethod(editingTransaction.paymentMethod);
      setNotes(editingTransaction.notes || '');
    } else {
      setType(defaultType);
      setTitle('');
      setAmount('');
      setDate(new Date().toISOString().slice(0, 10));
      const fallbackCat =
        defaultType === 'income'
          ? categories.find((c) => c.name === 'Others') ?? categories[0]
          : categories[0];
      setCategoryId(fallbackCat?.id ?? null);
      setPaymentMethod(defaultType === 'income' ? 'Bank Transfer' : 'UPI');
      setNotes('');
    }
  }, [isOpen, editingTransaction, defaultType, categories]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const trimmedTitle = title.trim();
    const numericAmount = Number(amount);

    if (!trimmedTitle) {
      setError('Enter a merchant or source name.');
      return;
    }
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setError('Enter an amount above zero.');
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      setError('Choose a valid date.');
      return;
    }

    setSaving(true);
    try {
      await onSave({
        id: editingTransaction?.id,
        title: trimmedTitle,
        amount: numericAmount,
        date,
        categoryId,
        paymentMethod,
        type,
        notes: notes.trim(),
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save transaction.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-start justify-center sm:pt-24 p-0 sm:p-5"
      style={{ background: 'rgba(15,27,76,0.55)', backdropFilter: 'blur(4px)' }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={editingTransaction ? 'Edit transaction' : 'Add transaction'}
        className="w-full max-w-[480px] rounded-t-[24px] sm:rounded-[24px] p-5 sm:p-6 flex flex-col gap-4"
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
              <Receipt className="w-5 h-5" />
            </span>
            <div>
              <h2
                className="text-[19px] font-extrabold"
                style={{ color: 'var(--head)' }}
              >
                {editingTransaction ? 'Edit transaction' : 'Add transaction'}
              </h2>
              <p className="sw-muted">
                {editingTransaction ? 'Update saved details' : 'Dated today unless changed'}
              </p>
            </div>
          </div>
          <button className="sw-ibtn" onClick={onClose} aria-label="Close dialog">
            <X className="w-[18px] h-[18px]" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1.5 text-[13px] font-semibold">
              Type
              <select
                className="sw-field"
                value={type}
                onChange={(e) => setType(e.target.value as TransactionType)}
              >
                <option value="expense">Expense</option>
                <option value="income">Income</option>
              </select>
            </label>

            <label className="flex flex-col gap-1.5 text-[13px] font-semibold">
              Amount
              <input
                className="sw-field"
                type="number"
                step="0.01"
                min="0.01"
                placeholder="0"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
            </label>

            <label className="col-span-2 flex flex-col gap-1.5 text-[13px] font-semibold">
              Merchant or source
              <input
                className="sw-field"
                placeholder={type === 'income' ? 'e.g. Salary or Freelance' : 'e.g. Swiggy'}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </label>

            <label className="flex flex-col gap-1.5 text-[13px] font-semibold">
              Category
              <select
                className="sw-field"
                value={categoryId ?? ''}
                onChange={(e) =>
                  setCategoryId(e.target.value ? Number(e.target.value) : null)
                }
              >
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1.5 text-[13px] font-semibold">
              Payment method
              <select
                className="sw-field"
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
              >
                {PAYMENT_METHODS.map((pm) => (
                  <option key={pm} value={pm}>
                    {pm}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1.5 text-[13px] font-semibold">
              Date
              <input
                type="date"
                className="sw-field"
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </label>

            <label className="flex flex-col gap-1.5 text-[13px] font-semibold">
              Notes (optional)
              <input
                className="sw-field"
                placeholder="Details..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </label>
          </div>

          {error && (
            <p className="text-[13px] font-semibold" style={{ color: 'var(--red)' }}>
              {error}
            </p>
          )}

          <div className="flex justify-end gap-2.5 pt-2">
            <button type="button" className="sw-btn" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" disabled={saving} className="sw-btn pri">
              {saving ? 'Saving...' : 'Save transaction'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
