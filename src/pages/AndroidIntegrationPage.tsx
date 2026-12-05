import { useState } from 'react';
import {
  CheckCircle2,
  Code2,
  Info,
  Send,
  ShieldCheck,
  Smartphone,
} from 'lucide-react';
import { api } from '../api/client';
import type { DetectionResult } from '../types';

interface AndroidIntegrationPageProps {
  onDetectionReceived: (detection: DetectionResult) => void;
}

export function AndroidIntegrationPage({
  onDetectionReceived,
}: AndroidIntegrationPageProps) {
  const [packageName, setPackageName] = useState(
    'com.google.android.apps.nbu.paisa.user'
  );
  const [title, setTitle] = useState('Google Pay');
  const [text, setText] = useState('You paid ₹450 to Starbucks using UPI.');
  const [testing, setTesting] = useState(false);
  const [error, setError] = useState('');

  const handleTestWebhook = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setTesting(true);
    try {
      const result = await api.ingestAndroidWebhook({ packageName, title, text });
      onDetectionReceived(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Webhook test failed.');
    } finally {
      setTesting(false);
    }
  };

  return (
    <div className="flex flex-col gap-5">
      {/* Honest Browser Constraint Banner */}
      <div
        className="sw-card flex items-start gap-3.5"
        style={{ background: 'var(--tint)', borderColor: 'var(--field)' }}
      >
        <Info className="w-5 h-5 shrink-0 mt-0.5" style={{ color: 'var(--accent)' }} />
        <div className="space-y-1 text-xs sm:text-sm">
          <p className="font-bold" style={{ color: 'var(--head)' }}>
            Browser Security Boundary & Companion App Architecture
          </p>
          <p className="sw-muted leading-relaxed">
            Standard web browsers cannot access Android system notifications directly.
            For the course demonstration, use the built-in{' '}
            <strong>Smart Detection</strong> simulator. On real Android devices, the
            companion app in{' '}
            <code className="px-1.5 py-0.5 rounded bg-black/20 font-mono text-xs">
              android-companion/
            </code>{' '}
            uses <code>NotificationListenerService</code> with explicit user consent and
            forwards payment alerts to{' '}
            <code className="px-1.5 py-0.5 rounded bg-black/20 font-mono text-xs">
              POST /api/notifications/ingest
            </code>
            .
          </p>
        </div>
      </div>

      {/* 4-Step Pipeline */}
      <div className="sw-card">
        <h2 className="text-base font-bold mb-4" style={{ color: 'var(--head)' }}>
          End-to-End Android Notification Ingestion Pipeline
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3.5">
          {[
            {
              step: '1. Explicit Consent',
              title: 'Notification Access',
              desc: 'User grants BIND_NOTIFICATION_LISTENER_SERVICE in Android Settings.',
              icon: ShieldCheck,
            },
            {
              step: '2. Package Filter',
              title: 'Whitelist Payment Apps',
              desc: 'Reads only GPay, PhonePe, Paytm, and approved bank packages.',
              icon: Smartphone,
            },
            {
              step: '3. Secure Ingest API',
              title: 'POST /api/notifications/ingest',
              desc: 'Companion sends payload to SpendWise backend and queues pending alert.',
              icon: Send,
            },
            {
              step: '4. Categorize Prompt',
              title: 'Notify & Save',
              desc: 'SpendWise alerts the user to assign a category and prevents duplicates.',
              icon: CheckCircle2,
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.step}
                className="rounded-[14px] p-4 space-y-2"
                style={{
                  background: 'var(--subtle)',
                  border: '1px solid var(--line)',
                }}
              >
                <div className="flex items-center justify-between">
                  <span
                    className="text-[11px] font-bold uppercase"
                    style={{ color: 'var(--accent)' }}
                  >
                    {item.step}
                  </span>
                  <Icon className="w-4 h-4" style={{ color: 'var(--accent)' }} />
                </div>
                <p className="text-sm font-bold">{item.title}</p>
                <p className="sw-muted text-xs leading-relaxed">{item.desc}</p>
              </div>
            );
          })}
        </div>
      </div>

      {/* Webhook Tester + Kotlin Snippet */}
      <div
        className="grid gap-[18px]"
        style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 420px), 1fr))' }}
      >
        <section className="sw-card flex flex-col gap-3.5">
          <div className="flex items-center gap-2">
            <Send className="w-4 h-4" style={{ color: 'var(--accent)' }} />
            <h3 className="text-base font-bold" style={{ color: 'var(--head)' }}>
              Test Android Companion Webhook
            </h3>
          </div>
          <p className="sw-muted text-xs">
            Simulates an Android device forwarding a live notification to{' '}
            <code>POST /api/notifications/ingest</code>.
          </p>

          <form onSubmit={handleTestWebhook} className="space-y-3">
            <label className="flex flex-col gap-1.5 text-[13px] font-semibold">
              Android Package Name
              <select
                value={packageName}
                onChange={(e) => {
                  const val = e.target.value;
                  setPackageName(val);
                  if (val.includes('paisa')) setTitle('Google Pay');
                  else if (val.includes('phonepe')) setTitle('PhonePe');
                  else if (val.includes('paytm')) setTitle('Paytm');
                  else setTitle('HDFC Bank');
                }}
                className="sw-field"
              >
                <option value="com.google.android.apps.nbu.paisa.user">
                  com.google.android.apps.nbu.paisa.user (Google Pay)
                </option>
                <option value="com.phonepe.app">com.phonepe.app (PhonePe)</option>
                <option value="net.one97.paytm">net.one97.paytm (Paytm)</option>
                <option value="com.android.mms">com.android.mms (Bank SMS)</option>
              </select>
            </label>

            <label className="flex flex-col gap-1.5 text-[13px] font-semibold">
              Notification Title
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="sw-field"
              />
            </label>

            <label className="flex flex-col gap-1.5 text-[13px] font-semibold">
              Notification Body
              <input
                type="text"
                value={text}
                onChange={(e) => setText(e.target.value)}
                className="sw-field"
              />
            </label>

            {error && (
              <p className="text-xs font-semibold" style={{ color: 'var(--red)' }}>
                {error}
              </p>
            )}

            <button type="submit" disabled={testing} className="sw-btn pri">
              {testing ? 'Sending Payload...' : 'Send Companion Webhook'}
            </button>
          </form>
        </section>

        <section
          className="sw-card flex flex-col gap-3"
          style={{
            background: 'var(--navy)',
            borderColor: 'var(--navy)',
            color: '#fff',
          }}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Code2 className="w-4 h-4 text-indigo-300" />
              <h3 className="text-sm font-bold truncate">
                SpendWiseNotificationListenerService.kt
              </h3>
            </div>
            <span
              className="sw-pill"
              style={{ background: '#312e81', color: '#e0e7ff' }}
            >
              Kotlin
            </span>
          </div>
          <pre className="text-[11px] leading-relaxed font-mono text-indigo-100 overflow-x-auto bg-black/30 rounded-xl p-4 border border-white/10">
{`class SpendWiseNotificationListenerService : NotificationListenerService() {
  private val allowedPackages = setOf(
    "com.google.android.apps.nbu.paisa.user", // Google Pay
    "com.phonepe.app",                        // PhonePe
    "net.one97.paytm"                         // Paytm
  )

  override fun onNotificationPosted(sbn: StatusBarNotification) {
    if (sbn.packageName !in allowedPackages) return
    val extras = sbn.notification.extras
    val title = extras.getString("android.title") ?: return
    val text = extras.getCharSequence("android.text")?.toString() ?: return

    sendToSpendWiseBackend(sbn.packageName, title, text)
  }
}`}
          </pre>
        </section>
      </div>
    </div>
  );
}
