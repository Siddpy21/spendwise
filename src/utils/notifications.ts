import type { CurrencyCode, DetectionResult } from '../types';
import { formatCurrency } from './format';

export function isBrowserNotificationSupported(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window;
}

export function getBrowserNotificationPermission(): NotificationPermission | 'unsupported' {
  if (!isBrowserNotificationSupported()) return 'unsupported';
  return Notification.permission;
}

export async function requestBrowserNotificationPermission(): Promise<NotificationPermission | 'unsupported'> {
  if (!isBrowserNotificationSupported()) return 'unsupported';
  if (Notification.permission === 'granted') return 'granted';
  return await Notification.requestPermission();
}

export function triggerPaymentAppNotification(
  detection: DetectionResult,
  currency: CurrencyCode,
  onClickAction?: () => void
): boolean {
  if (!isBrowserNotificationSupported() || Notification.permission !== 'granted') {
    return false;
  }

  const { parsed } = detection;
  const formattedAmt = formatCurrency(parsed.amount, currency);
  const title = `SpendWise: ${parsed.sourceApp} Payment (${formattedAmt})`;
  const body = `You ${parsed.type === 'income' ? 'received' : 'paid'} ${formattedAmt} ${
    parsed.type === 'income' ? 'from' : 'to'
  } ${parsed.merchant} via ${parsed.paymentMethod}. Tap to choose category (Suggested: ${
    parsed.suggestedCategory
  }).`;

  try {
    const notification = new Notification(title, {
      body,
      tag: `spendwise-${parsed.fingerprint}`,
      requireInteraction: true,
    });
    notification.onclick = () => {
      window.focus();
      onClickAction?.();
      notification.close();
    };
    return true;
  } catch {
    return false;
  }
}
