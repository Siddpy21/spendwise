import { useEffect, useState } from 'react';
import { AlertTriangle, Sparkles, X } from 'lucide-react';
import type { Category, CurrencyCode, DetectionResult } from '../types';
import { formatCurrency, formatDateShort } from '../utils/format';
import { CategoryIcon, getTileStyle } from '../utils/icons';

interface NotificationDetectedModalProps {
  detection: DetectionResult | null;
  categories: Category[];
  currency: CurrencyCode;
  isDark: boolean;
  onConfirm: (payload: {
    rawText: string;
    sourceApp: string;
    amount: number;
    merchant: string;
    date: string;
    paymentMethod: string;
    type: 'income' | 'expense';
    categoryId: number | null;
    categoryName: string;
    allowDuplicate?: boolean;
    pendingId?: number;
  }) => Promise<void>;
  onIgnore: (detection: DetectionResult) => Promise<void>;
  onClose: () => void;
}

export function NotificationDetectedModal({
  detection,
  categories,
  currency,
  isDark,
  onConfirm,
  onIgnore,
  onClose,
}: NotificationDetectedModalProps) {
  const [selectedCategoryId, setSelectedCategoryId] = useState<number | null>(null);
  const [merchant, setMerchant] = useState('');
  const [allowDuplicate, setAllowDuplicate] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!detection) return;
    setMerchant(detection.parsed.merchant);
    setAllowDuplicate(false);
    setError('');
    const matched = categories.find(
      (c) => c.name.toLowerCase() === detection.parsed.suggestedCategory.toLowerCase()
    );
    setSelectedCategoryId(matched?.id ?? categories[0]?.id ?? null);
  }, [detection, categories]);

  if (!detection) return null;

  const { parsed, isDuplicate, duplicateReason, pendingId } = detection;
  const selectedCategory = categories.find((c) => c.id === selectedCategoryId);

  const handleConfirm = async () => {
    setError('');
    setSubmitting(true);
    try {
      await onConfirm({
        rawText: parsed.rawText,
        sourceApp: parsed.sourceApp,
        amount: parsed.amount,
        merchant: merchant.trim() || parsed.merchant,
        date: parsed.date,
        paymentMethod: parsed.paymentMethod,
        type: parsed.type,
        categoryId: selectedCategoryId,
        categoryName: selectedCategory?.name || parsed.suggestedCategory,
        allowDuplicate,
        pendingId,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save transaction.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleIgnore = async () => {
    setError('');
    setSubmitting(true);
    try {
      await onIgnore(detection);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to ignore notification.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-start justify-center sm:pt-20 p-0 sm:p-5"
      style={{ background: 'rgba(15,27,76,0.55)', backdropFilter: 'blur(4px)' }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="New Payment Detected!"
        className="w-full max-w-[640px] max-h-[92vh] overflow-y-auto rounded-t-[24px] sm:rounded-[24px] p-5 sm:p-6 flex flex-col gap-4"
        style={{
          background: 'var(--surface)',
          border: '1px solid var(--line)',
          boxShadow: '0 30px 80px rgba(8,14,45,0.45)',
        }}
      >
        {/* Modal Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <span
              className="sw-tile"
              style={{ background: 'var(--tint)', color: 'var(--accent)' }}
            >
              <Sparkles className="w-5 h-5" />
            </span>
            <div>
              <h2
                className="text-[19px] font-extrabold"
                style={{ color: 'var(--head)' }}
              >
                New Payment Detected!
              </h2>
              <p className="sw-muted">
                Where should we categorize this {parsed.type}?
              </p>
            </div>
          </div>
          <button
            className="sw-ibtn"
            aria-label="Close dialog"
            onClick={onClose}
          >
            <X className="w-[18px] h-[18px]" />
          </button>
        </div>

        {/* Summary Strip matching reference UI */}
        <div
          className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] px-4 py-3.5"
          style={{ background: 'var(--subtle)' }}
        >
          <div className="min-w-0 flex-1">
            <input
              type="text"
              value={merchant}
              onChange={(e) => setMerchant(e.target.value)}
              aria-label="Detected merchant"
              className="font-bold text-base bg-transparent border-b border-transparent focus:border-indigo-400 outline-none w-full"
              style={{ color: 'var(--head)' }}
            />
            <p className="sw-muted text-xs mt-0.5">
              {parsed.sourceApp} · {parsed.paymentMethod} · {formatDateShort(parsed.date)}
            </p>
          </div>
          <span
            className="text-[26px] font-extrabold tracking-tight"
            style={{
              color: parsed.type === 'income' ? 'var(--green)' : 'var(--head)',
            }}
          >
            {parsed.type === 'income' ? '+' : ''}
            {formatCurrency(parsed.amount, currency)}
          </span>
        </div>

        {/* Raw alert preview */}
        <p className="text-xs px-1" style={{ color: 'var(--muted)' }}>
          Alert: “{parsed.rawText}” — <span className="italic">{parsed.suggestionReason}</span>
        </p>

        {/* Duplicate Guard */}
        {isDuplicate && (
          <div
            className="rounded-xl p-3.5 text-xs space-y-2 border"
            style={{
              background: 'var(--amber-bg)',
              color: 'var(--amber)',
              borderColor: 'var(--amber)',
            }}
          >
            <div className="flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold">Possible Duplicate Payment Detected</p>
                <p className="opacity-90 mt-0.5">{duplicateReason}</p>
              </div>
            </div>
            <label className="flex items-center gap-2 cursor-pointer font-semibold">
              <input
                type="checkbox"
                checked={allowDuplicate}
                onChange={(e) => setAllowDuplicate(e.target.checked)}
              />
              Save anyway (this is a separate payment)
            </label>
          </div>
        )}

        {/* Category Picker Grid matching reference UI */}
        <div
          className="grid gap-2.5"
          style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(125px, 1fr))' }}
        >
          {categories.map((cat) => {
            const on = cat.id === selectedCategoryId;
            const isSuggested =
              cat.name.toLowerCase() === parsed.suggestedCategory.toLowerCase();
            return (
              <button
                key={cat.id}
                type="button"
                aria-pressed={on}
                onClick={() => setSelectedCategoryId(cat.id)}
                className="flex flex-col items-center gap-1.5 rounded-[14px] px-2 pt-2.5 pb-2 transition"
                style={{
                  border: on ? '2px solid #4f46e5' : '2px solid var(--line)',
                  background: on ? 'var(--tint)' : 'var(--surface)',
                  color: 'var(--text)',
                }}
              >
                <span className="sw-tile" style={getTileStyle(cat.color, isDark)}>
                  <CategoryIcon name={cat.icon} className="w-[19px] h-[19px]" />
                </span>
                <span className="text-xs font-semibold text-center leading-tight">
                  {cat.name}
                </span>
                <span
                  className="text-[11px] font-bold min-h-[14px]"
                  style={{ color: 'var(--accent)' }}
                >
                  {isSuggested ? 'Suggested' : ''}
                </span>
              </button>
            );
          })}
        </div>

        {error && (
          <p className="text-xs font-semibold" style={{ color: 'var(--red)' }}>
            {error}
          </p>
        )}

        {/* Buttons */}
        <div className="flex gap-2.5 pt-1">
          <button
            type="button"
            disabled={submitting}
            onClick={handleIgnore}
            className="sw-btn flex-1"
          >
            Ignore
          </button>
          <button
            type="button"
            disabled={submitting || (isDuplicate && !allowDuplicate)}
            onClick={handleConfirm}
            className="sw-btn pri flex-[2]"
          >
            {submitting ? 'Saving...' : 'Confirm & Save'}
          </button>
        </div>
      </div>
    </div>
  );
}
