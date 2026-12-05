import { useEffect, useState } from 'react';
import { Download, RefreshCw } from 'lucide-react';
import type { CurrencyCode, UserProfile } from '../types';
import {
  getBrowserNotificationPermission,
  requestBrowserNotificationPermission,
} from '../utils/notifications';

interface SettingsPageProps {
  user: UserProfile | null;
  isDark: boolean;
  onToggleDark: () => void;
  onUpdateUser: (payload: Partial<UserProfile>) => Promise<void>;
  onOpenMonthlyBudget: () => void;
  onExportJson: () => Promise<void>;
  onRequestWipe: () => void;
  onResetDemoData: () => Promise<void>;
}

function SwitchRow({
  label,
  sub,
  checked,
  onToggle,
}: {
  label: string;
  sub: string;
  checked: boolean;
  onToggle: () => void;
}) {
  return (
    <div className="flex items-center justify-between gap-4">
      <div>
        <p className="font-semibold text-sm">{label}</p>
        <p className="sw-muted text-xs">{sub}</p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={onToggle}
        className="w-12 h-7 rounded-full p-[3px] flex items-center transition shrink-0"
        style={{
          justifyContent: checked ? 'flex-end' : 'flex-start',
          background: checked ? '#4f46e5' : '#9aa2bb',
        }}
      >
        <span className="w-[22px] h-[22px] rounded-full bg-white block" />
      </button>
    </div>
  );
}

export function SettingsPage({
  user,
  isDark,
  onToggleDark,
  onUpdateUser,
  onOpenMonthlyBudget,
  onExportJson,
  onRequestWipe,
  onResetDemoData,
}: SettingsPageProps) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [currency, setCurrency] = useState<CurrencyCode>('INR');
  const [autoDetect, setAutoDetect] = useState(true);
  const [duplicateProtection, setDuplicateProtection] = useState(true);
  const [warnAt, setWarnAt] = useState('70');
  const [privacyLocalOnly, setPrivacyLocalOnly] = useState(true);
  const [browserPerm, setBrowserPerm] = useState(() =>
    getBrowserNotificationPermission()
  );
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!user) return;
    setName(user.name);
    setEmail(user.email);
    setCurrency(user.currency);
    setAutoDetect(user.notificationAutoDetect);
    setDuplicateProtection(user.duplicateProtection);
    setWarnAt(String(user.budgetWarningPct));
    setPrivacyLocalOnly(user.privacyLocalOnly);
  }, [user]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onUpdateUser({
        name,
        email,
        currency,
        notificationAutoDetect: autoDetect,
        duplicateProtection,
        budgetWarningPct: Number(warnAt),
        privacyLocalOnly,
      });
    } finally {
      setSaving(false);
    }
  };

  const handlePersistToggle = async (patch: Partial<UserProfile>) => {
    await onUpdateUser(patch);
  };

  return (
    <div
      className="grid gap-[18px]"
      style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 420px), 1fr))' }}
    >
      {/* Profile Card */}
      <form onSubmit={handleSaveProfile} className="sw-card flex flex-col gap-3.5">
        <h2 className="text-base font-bold" style={{ color: 'var(--head)' }}>
          Profile
        </h2>
        <label className="flex flex-col gap-1.5 text-[13px] font-semibold">
          Full name
          <input
            className="sw-field"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        <label className="flex flex-col gap-1.5 text-[13px] font-semibold">
          Email
          <input
            type="email"
            className="sw-field"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </label>
        <label className="flex flex-col gap-1.5 text-[13px] font-semibold">
          Currency
          <select
            className="sw-field"
            value={currency}
            onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
          >
            <option value="INR">Indian Rupee (INR ₹) – default</option>
            <option value="USD">US Dollar (USD $)</option>
            <option value="EUR">Euro (EUR €)</option>
            <option value="GBP">British Pound (GBP £)</option>
          </select>
        </label>
        <p className="sw-muted text-xs">
          Changing currency updates the display symbol across all screens.
        </p>
        <button type="submit" disabled={saving} className="sw-btn pri">
          {saving ? 'Saving...' : 'Save profile'}
        </button>
      </form>

      {/* Appearance Card */}
      <section className="sw-card flex flex-col gap-4">
        <h2 className="text-base font-bold" style={{ color: 'var(--head)' }}>
          Appearance
        </h2>
        <SwitchRow
          label="Dark mode"
          sub="Easier on the eyes at night"
          checked={isDark}
          onToggle={onToggleDark}
        />
      </section>

      {/* Notification Preferences Card */}
      <section className="sw-card flex flex-col gap-4">
        <h2 className="text-base font-bold" style={{ color: 'var(--head)' }}>
          Notification preferences
        </h2>
        <SwitchRow
          label="Payment detection"
          sub="Ask me to categorize new payments"
          checked={autoDetect}
          onToggle={() => {
            const next = !autoDetect;
            setAutoDetect(next);
            void handlePersistToggle({ notificationAutoDetect: next });
          }}
        />
        <SwitchRow
          label="Duplicate protection"
          sub="Prevent duplicate payment notifications"
          checked={duplicateProtection}
          onToggle={() => {
            const next = !duplicateProtection;
            setDuplicateProtection(next);
            void handlePersistToggle({ duplicateProtection: next });
          }}
        />
        <SwitchRow
          label="App push notifications"
          sub={
            browserPerm === 'granted'
              ? 'Enabled — alerts fire when payments arrive'
              : 'Send OS/browser notification to categorize payments'
          }
          checked={browserPerm === 'granted'}
          onToggle={async () => {
            const res = await requestBrowserNotificationPermission();
            setBrowserPerm(res);
          }}
        />
      </section>

      {/* Budget Preferences Card */}
      <section className="sw-card flex flex-col gap-3.5">
        <h2 className="text-base font-bold" style={{ color: 'var(--head)' }}>
          Budget preferences
        </h2>
        <label className="flex flex-col gap-1.5 text-[13px] font-semibold">
          Warn me when a budget reaches
          <select
            className="sw-field"
            value={warnAt}
            onChange={(e) => {
              const v = e.target.value;
              setWarnAt(v);
              void handlePersistToggle({ budgetWarningPct: Number(v) });
            }}
          >
            <option value="70">70%</option>
            <option value="80">80%</option>
            <option value="90">90%</option>
          </select>
        </label>
        <label className="flex flex-col gap-1.5 text-[13px] font-semibold">
          Budget month starts on
          <select className="sw-field" defaultValue="1">
            <option value="1">1st of the month</option>
            <option value="salary">Salary date</option>
          </select>
        </label>
        <button type="button" className="sw-btn" onClick={onOpenMonthlyBudget}>
          Edit monthly budget
        </button>
      </section>

      {/* Privacy & Data Management Card */}
      <section className="sw-card flex flex-col gap-4 md:col-span-2">
        <h2 className="text-base font-bold" style={{ color: 'var(--head)' }}>
          Privacy & Data Management
        </h2>
        <SwitchRow
          label="Local-only processing"
          sub="Keep notification parsing and SQLite storage on this device"
          checked={privacyLocalOnly}
          onToggle={() => {
            const next = !privacyLocalOnly;
            setPrivacyLocalOnly(next);
            void handlePersistToggle({ privacyLocalOnly: next });
          }}
        />
        <div className="flex flex-wrap gap-2.5 pt-2">
          <button type="button" className="sw-btn text-xs" onClick={onExportJson}>
            <Download className="w-4 h-4" />
            Export JSON backup
          </button>
          <button type="button" className="sw-btn text-xs" onClick={onResetDemoData}>
            <RefreshCw className="w-4 h-4" />
            Reset demo data
          </button>
          <button
            type="button"
            className="sw-btn text-xs"
            style={{ color: 'var(--red)', borderColor: 'var(--red-line)' }}
            onClick={onRequestWipe}
          >
            Delete all transactions
          </button>
        </div>
      </section>
    </div>
  );
}
