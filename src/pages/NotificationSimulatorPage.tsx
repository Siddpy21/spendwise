import { useState } from 'react';
import {
  BellRing,
  Calendar,
  CreditCard,
  IndianRupee,
  Smartphone,
  Sparkles,
  Store,
} from 'lucide-react';
import type { CurrencyCode, DetectionResult, NotificationRecord } from '../types';
import { formatCurrency, formatDateShort } from '../utils/format';
import {
  getBrowserNotificationPermission,
  requestBrowserNotificationPermission,
} from '../utils/notifications';

interface NotificationSimulatorPageProps {
  history: NotificationRecord[];
  latestDetection: DetectionResult | null;
  currency: CurrencyCode;
  onSimulateNotification: (rawText: string, sourceApp?: string) => Promise<void>;
  onReviewLatest: () => void;
}

const SAMPLE_NOTIFICATIONS = [
  {
    label: 'Google Pay · Starbucks ₹450',
    sourceApp: 'Google Pay',
    text: 'Google Pay: You paid ₹450 to Starbucks using UPI.',
  },
  {
    label: 'PhonePe · Swiggy ₹1,250',
    sourceApp: 'PhonePe',
    text: 'PhonePe: Paid ₹1,250 to Swiggy via UPI Ref 432198',
  },
  {
    label: 'Paytm · Uber India ₹299',
    sourceApp: 'Paytm',
    text: 'Paytm: Rs. 299.00 paid to Uber India from Paytm Wallet',
  },
  {
    label: 'HDFC Bank · Zomato ₹1,899',
    sourceApp: 'HDFC Bank',
    text: 'HDFC Bank: Rs.1,899.00 debited from a/c **4521 on 05-12-26 to Zomato via UPI.',
  },
  {
    label: 'ICICI Bank · Amazon ₹850',
    sourceApp: 'ICICI Bank',
    text: 'ICICI Bank: Acct XX890 debited for Rs 850.00 on 04-12-2026; Amazon India credited.',
  },
  {
    label: 'SBI Bank · Allowance +₹15,000',
    sourceApp: 'SBI Bank',
    text: 'SBI: INR 15,000.00 credited to A/c X1234 on 01-12-26 - Monthly Allowance',
  },
];

export function NotificationSimulatorPage({
  history,
  latestDetection,
  currency,
  onSimulateNotification,
  onReviewLatest,
}: NotificationSimulatorPageProps) {
  const [rawText, setRawText] = useState(
    'Google Pay: You paid ₹450 to Starbucks using UPI.'
  );
  const [sourceApp, setSourceApp] = useState('Auto');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [permState, setPermState] = useState(() =>
    getBrowserNotificationPermission()
  );

  const handleEnableBrowserAlerts = async () => {
    const result = await requestBrowserNotificationPermission();
    setPermState(result);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await onSimulateNotification(rawText, sourceApp);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to parse notification text.'
      );
    } finally {
      setLoading(false);
    }
  };

  const activeParsed = latestDetection?.parsed;

  return (
    <div className="flex flex-col gap-5">
      {/* Browser Push Notification Permission Strip */}
      <div
        className="sw-card flex flex-wrap items-center justify-between gap-3"
        style={{ background: 'var(--tint)', borderColor: 'var(--field)' }}
      >
        <div className="flex items-center gap-3">
          <span
            className="sw-tile"
            style={{ background: 'var(--navy)', color: '#fff' }}
          >
            <BellRing className="w-5 h-5" />
          </span>
          <div>
            <p className="font-bold text-sm" style={{ color: 'var(--head)' }}>
              Get Instant App Notifications After Any Payment
            </p>
            <p className="sw-muted text-xs">
              {permState === 'granted'
                ? 'Browser notifications enabled — SpendWise will alert you immediately when a payment notification arrives.'
                : permState === 'denied'
                  ? 'Browser notifications blocked in browser settings; in-app categorization popups still work automatically.'
                  : 'Allow desktop/mobile browser notifications so SpendWise notifies you right after a payment to pick its category.'}
            </p>
          </div>
        </div>
        {permState !== 'granted' && permState !== 'unsupported' && (
          <button
            type="button"
            onClick={handleEnableBrowserAlerts}
            className="sw-btn pri text-xs"
            style={{ minHeight: 38 }}
          >
            Enable App Notifications
          </button>
        )}
      </div>

      {/* Reference UI 2x2 Grid */}
      <div
        className="grid gap-[18px]"
        style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 440px), 1fr))' }}
      >
        {/* Card 1: Navy Latest Payment Notification */}
        <section
          className="sw-card flex flex-col gap-3.5"
          style={{
            background: 'var(--navy)',
            borderColor: 'var(--navy)',
            color: '#fff',
          }}
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-bold">Latest payment notification</h2>
            <span
              className="sw-pill"
              style={{ background: '#312e81', color: '#e0e7ff' }}
            >
              Simulated
            </span>
          </div>

          {activeParsed ? (
            <>
              <div
                className="rounded-[18px] p-4 flex gap-3"
                style={{ background: 'var(--surface)', color: 'var(--text)' }}
              >
                <span
                  className="sw-tile"
                  style={{ background: 'var(--tint2)', color: 'var(--accent2)' }}
                >
                  <Smartphone className="w-5 h-5" />
                </span>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold">{activeParsed.sourceApp}</span>
                    <span className="sw-muted">now</span>
                  </div>
                  <p className="mt-1 text-[15px]">{activeParsed.rawText}</p>
                </div>
              </div>
              <div className="flex items-center gap-2 text-xs text-indigo-200">
                <Sparkles className="w-4 h-4 shrink-0" />
                <span>Payment details read. Waiting for your category.</span>
              </div>
              <button
                type="button"
                className="sw-btn"
                onClick={onReviewLatest}
              >
                Review and categorize
              </button>
            </>
          ) : (
            <p className="text-center text-indigo-200 py-6 text-sm">
              Click a sample alert or paste any Google Pay / PhonePe / Paytm / Bank SMS
              below to trigger detection.
            </p>
          )}

          {/* Custom notification input */}
          <form onSubmit={handleSubmit} className="space-y-2.5 pt-2 border-t border-white/15">
            <div className="flex gap-2">
              <select
                value={sourceApp}
                onChange={(e) => setSourceApp(e.target.value)}
                className="rounded-xl px-3 py-2 text-xs font-semibold bg-white/10 text-white border border-white/20 outline-none"
              >
                <option value="Auto" className="text-slate-900">Auto-detect</option>
                <option value="Google Pay" className="text-slate-900">Google Pay</option>
                <option value="PhonePe" className="text-slate-900">PhonePe</option>
                <option value="Paytm" className="text-slate-900">Paytm</option>
                <option value="Bank SMS" className="text-slate-900">Bank SMS</option>
              </select>
              <input
                type="text"
                value={rawText}
                onChange={(e) => setRawText(e.target.value)}
                placeholder="Paste payment notification message..."
                className="flex-1 rounded-xl px-3 py-2 text-xs bg-white/10 text-white placeholder:text-indigo-200/70 border border-white/20 outline-none"
              />
            </div>
            {error && <p className="text-xs text-red-300 font-semibold">{error}</p>}
            <button
              type="submit"
              disabled={loading || !rawText.trim()}
              className="sw-btn pri w-full"
            >
              {loading ? 'Processing...' : 'Simulate Payment Notification'}
            </button>
          </form>

          {/* 1-Click Sample Chips */}
          <div className="flex flex-wrap gap-1.5 pt-1">
            {SAMPLE_NOTIFICATIONS.map((s) => (
              <button
                key={s.label}
                type="button"
                onClick={() => {
                  setRawText(s.text);
                  setSourceApp(s.sourceApp);
                  void onSimulateNotification(s.text, s.sourceApp);
                }}
                className="rounded-full px-2.5 py-1 text-[11px] font-semibold bg-white/10 hover:bg-white/20 text-indigo-100 transition"
              >
                {s.label}
              </button>
            ))}
          </div>
        </section>

        {/* Card 2: Extracted Information */}
        <section className="sw-card flex flex-col gap-3.5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-bold" style={{ color: 'var(--head)' }}>
              Extracted information
            </h2>
            <span
              className="sw-pill"
              style={{ background: 'var(--tint)', color: 'var(--accent2)' }}
            >
              AI extraction
            </span>
          </div>

          {[
            {
              label: 'Amount',
              value: activeParsed
                ? formatCurrency(activeParsed.amount, currency)
                : '—',
              icon: IndianRupee,
            },
            {
              label: 'Merchant',
              value: activeParsed ? activeParsed.merchant : '—',
              icon: Store,
            },
            {
              label: 'Payment method',
              value: activeParsed ? activeParsed.paymentMethod : '—',
              icon: CreditCard,
            },
            {
              label: 'Date',
              value: activeParsed ? formatDateShort(activeParsed.date) : '—',
              icon: Calendar,
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.label}
                className="flex items-center gap-3 rounded-[14px] p-3"
                style={{ border: '1px solid var(--line)' }}
              >
                <span
                  className="sw-tile"
                  style={{ background: 'var(--tint)', color: 'var(--accent)' }}
                >
                  <Icon className="w-[18px] h-[18px]" />
                </span>
                <span className="sw-muted flex-1">{item.label}</span>
                <span className="font-bold text-base">{item.value}</span>
              </div>
            );
          })}
        </section>

        {/* Card 3: How Detection Works */}
        <section className="sw-card flex flex-col gap-3.5">
          <h2 className="text-base font-bold" style={{ color: 'var(--head)' }}>
            How detection works
          </h2>
          {[
            {
              n: 1,
              title: 'A payment alert arrives',
              sub: 'From Google Pay, PhonePe, Paytm, or a banking SMS you allow.',
            },
            {
              n: 2,
              title: 'SpendWise reads the details',
              sub: 'Extracts amount, merchant, payment method, date, and suggests a category.',
            },
            {
              n: 3,
              title: 'You choose and confirm',
              sub: 'A notification prompts you to assign a category; duplicates are blocked automatically.',
            },
          ].map((step) => (
            <div key={step.n} className="flex items-start gap-3">
              <span
                className="sw-tile font-bold text-[13px] text-white"
                style={{
                  width: 30,
                  height: 30,
                  borderRadius: 99,
                  background: 'var(--navy)',
                }}
              >
                {step.n}
              </span>
              <div>
                <p className="font-semibold text-sm">{step.title}</p>
                <p className="sw-muted text-xs mt-0.5">{step.sub}</p>
              </div>
            </div>
          ))}
        </section>

        {/* Card 4: Detection History */}
        <section className="sw-card flex flex-col gap-3.5">
          <h2 className="text-base font-bold" style={{ color: 'var(--head)' }}>
            Detection history
          </h2>
          {history.length === 0 ? (
            <p className="sw-muted text-center py-8">
              Confirmed, ignored, and duplicate-blocked payments will appear here.
            </p>
          ) : (
            <div className="space-y-3 max-h-[280px] overflow-y-auto pr-1">
              {history.map((h) => (
                <div key={h.id} className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-semibold text-sm truncate">
                      {h.parsedMerchant} · {formatCurrency(h.parsedAmount, currency)}
                    </p>
                    <p className="sw-muted text-xs truncate">
                      {h.sourceApp} · {h.parsedPaymentMethod} ·{' '}
                      {formatDateShort(h.parsedDate)} · {h.suggestedCategory}
                    </p>
                  </div>
                  <span
                    className="sw-pill"
                    style={
                      h.status === 'confirmed'
                        ? { background: 'var(--green-bg)', color: 'var(--green)' }
                        : h.status === 'duplicate_blocked'
                          ? { background: 'var(--amber-bg)', color: 'var(--amber)' }
                          : { background: 'var(--subtle)', color: 'var(--soft)' }
                    }
                  >
                    {h.status === 'confirmed'
                      ? 'Saved'
                      : h.status === 'duplicate_blocked'
                        ? 'Duplicate Blocked'
                        : h.status === 'pending'
                          ? 'Pending'
                          : 'Ignored'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
