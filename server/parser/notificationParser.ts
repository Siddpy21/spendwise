import crypto from 'node:crypto';
import type { ParsedNotification, TransactionType } from '../types.js';

const MONTH_MAP: Record<string, string> = {
  jan: '01',
  feb: '02',
  mar: '03',
  apr: '04',
  may: '05',
  jun: '06',
  jul: '07',
  aug: '08',
  sep: '09',
  oct: '10',
  nov: '11',
  dec: '12',
};

const CATEGORY_RULES: Array<{ category: string; keywords: string[] }> = [
  {
    category: 'Food & Dining',
    keywords: [
      'starbucks',
      'swiggy',
      'zomato',
      'mcdonald',
      'dominos',
      'kfc',
      'cafe',
      'coffee',
      'restaurant',
      'bakery',
      'biryani',
      'pizza',
      'burger',
      'blinkit',
      'zepto',
      'bigbasket',
      'grocer',
      'tea',
      'canteen',
      'mess',
      'dhaba',
    ],
  },
  {
    category: 'Transportation',
    keywords: [
      'uber',
      'ola',
      'rapido',
      'metro',
      'irctc',
      'redbus',
      'petrol',
      'diesel',
      'fuel',
      'indian oil',
      'bharat petroleum',
      'hpcl',
      'shell',
      'fastag',
      'parking',
      'indigo',
      'air india',
      'cab',
      'auto',
    ],
  },
  {
    category: 'Shopping',
    keywords: [
      'amazon',
      'flipkart',
      'myntra',
      'ajio',
      'meesho',
      'nykaa',
      'decathlon',
      'zara',
      'h&m',
      'mall',
      'reliance digital',
      'croma',
      'apple store',
      'ikea',
      'dmart',
      'mart',
    ],
  },
  {
    category: 'Entertainment',
    keywords: [
      'netflix',
      'spotify',
      'prime video',
      'hotstar',
      'disney',
      'bookmyshow',
      'pvr',
      'inox',
      'cinema',
      'youtube',
      'steam',
      'playstation',
      'gaming',
      'concert',
    ],
  },
  {
    category: 'Education',
    keywords: [
      'coursera',
      'udemy',
      'edx',
      'nptel',
      'college',
      'university',
      'tuition',
      'exam',
      'book',
      'stationery',
      'xerox',
      'library',
      'chegg',
      'leetcode',
      'github',
      'hostel',
    ],
  },
  {
    category: 'Bills & Utilities',
    keywords: [
      'airtel',
      'jio',
      'vi ',
      'vodafone',
      'bsnl',
      'electricity',
      'bescom',
      'mseb',
      'tata power',
      'water bill',
      'gas',
      'indane',
      'broadband',
      'wifi',
      'act fibernet',
      'recharge',
      'dth',
      'rent',
    ],
  },
  {
    category: 'Healthcare',
    keywords: [
      'apollo',
      'pharmeasy',
      '1mg',
      'netmeds',
      'medplus',
      'pharmacy',
      'hospital',
      'clinic',
      'doctor',
      'dental',
      'diagnostic',
      'lal path',
      'thyrocare',
      'medical',
      'gym',
    ],
  },
];

export function formatLocalDate(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function computeNotificationFingerprint(
  rawText: string,
  date: string
): string {
  const normalized = rawText
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
  return crypto
    .createHash('sha256')
    .update(`${normalized}|${date}`)
    .digest('hex')
    .slice(0, 24);
}

function detectSourceApp(rawText: string, explicitSource?: string): string {
  if (explicitSource && explicitSource.trim() && explicitSource !== 'Auto') {
    return explicitSource.trim();
  }
  const lower = rawText.toLowerCase();
  if (lower.includes('google pay') || lower.includes('gpay')) return 'Google Pay';
  if (lower.includes('phonepe')) return 'PhonePe';
  if (lower.includes('paytm')) return 'Paytm';
  if (lower.includes('hdfc')) return 'HDFC Bank';
  if (lower.includes('sbi')) return 'SBI Bank';
  if (lower.includes('icici')) return 'ICICI Bank';
  if (lower.includes('axis')) return 'Axis Bank';
  if (lower.includes('kotak')) return 'Kotak Bank';
  if (lower.includes('bank') || lower.includes('a/c') || lower.includes('acct')) {
    return 'Bank SMS';
  }
  return 'Payment App';
}

function detectTransactionType(rawText: string): TransactionType {
  const lower = rawText.toLowerCase();
  const debitSignals = [
    'you paid',
    'paid rs',
    'paid ₹',
    'paid inr',
    'debited',
    'spent',
    'sent',
    'purchase',
    'payment of',
    'withdrawn',
    'deducted',
  ];
  const creditSignals = [
    'received',
    'credited to a/c',
    'credited to acct',
    'credited to your',
    'deposited',
    'refund',
    'cashback',
    'salary',
    'money received',
  ];

  // Check explicit debit wording first to handle SMS like:
  // "Acct XX890 debited for Rs 850.00; Amazon India credited."
  if (debitSignals.some((signal) => lower.includes(signal))) {
    return 'expense';
  }
  if (creditSignals.some((signal) => lower.includes(signal))) {
    return 'income';
  }
  if (/\bcredited\b/i.test(lower) && !/\bdebited\b/i.test(lower)) {
    return 'income';
  }
  return 'expense';
}

function detectPaymentMethod(rawText: string, sourceApp: string): string {
  const lower = rawText.toLowerCase();
  if (lower.includes('credit card') || /\bcc\b/.test(lower)) return 'Credit Card';
  if (lower.includes('debit card') || /\bdc\b/.test(lower)) return 'Debit Card';
  if (lower.includes('wallet')) return 'Wallet';
  if (lower.includes('net banking') || lower.includes('netbanking')) {
    return 'Net Banking';
  }
  if (lower.includes('imps') || lower.includes('neft') || lower.includes('rtgs')) {
    return 'Bank Transfer';
  }
  if (lower.includes('upi')) return 'UPI';
  if (['Google Pay', 'PhonePe', 'Paytm'].includes(sourceApp)) return 'UPI';
  return 'Bank Transfer';
}

function extractAmount(rawText: string): number {
  const patterns = [
    /(?:₹|rs\.?|inr|\$|€|£)\s*([\d,]+(?:\.\d{1,2})?)/i,
    /([\d,]+(?:\.\d{1,2})?)\s*(?:rs\.?|inr)/i,
  ];

  for (const pattern of patterns) {
    const match = rawText.match(pattern);
    if (match && match[1]) {
      const cleaned = match[1].replace(/,/g, '');
      const value = Number.parseFloat(cleaned);
      if (Number.isFinite(value) && value > 0) {
        return Math.round(value * 100) / 100;
      }
    }
  }
  return 0;
}

function extractDate(rawText: string, fallbackDate?: string): string {
  // Match YYYY-MM-DD
  const isoMatch = rawText.match(/\b(\d{4})-(\d{2})-(\d{2})\b/);
  if (isoMatch) {
    return `${isoMatch[1]}-${isoMatch[2]}-${isoMatch[3]}`;
  }

  // Match DD-MMM-YY or DD-MMM-YYYY (e.g. 05-Dec-26 or 05-Dec-2026)
  const namedMonthMatch = rawText.match(
    /\b(\d{1,2})[-/\s]([A-Za-z]{3})[-/\s](\d{2,4})\b/
  );
  if (namedMonthMatch) {
    const day = namedMonthMatch[1].padStart(2, '0');
    const month = MONTH_MAP[namedMonthMatch[2].toLowerCase()];
    const rawYear = namedMonthMatch[3];
    const year = rawYear.length === 2 ? `20${rawYear}` : rawYear;
    if (month) {
      return `${year}-${month}-${day}`;
    }
  }

  // Match DD-MM-YY or DD/MM/YYYY
  const numericMatch = rawText.match(/\b(\d{1,2})[-/](\d{1,2})[-/](\d{2,4})\b/);
  if (numericMatch) {
    const day = numericMatch[1].padStart(2, '0');
    const month = numericMatch[2].padStart(2, '0');
    const rawYear = numericMatch[3];
    const year = rawYear.length === 2 ? `20${rawYear}` : rawYear;
    const monthNum = Number.parseInt(month, 10);
    const dayNum = Number.parseInt(day, 10);
    if (monthNum >= 1 && monthNum <= 12 && dayNum >= 1 && dayNum <= 31) {
      return `${year}-${month}-${day}`;
    }
  }

  return fallbackDate || formatLocalDate();
}

function cleanMerchantName(candidate: string): string {
  return candidate
    .replace(/\b(?:using|via|from|on|ref|utr|txn|id|upi|a\/c|acct)\b.*$/i, '')
    .replace(/[.;:,]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractMerchant(rawText: string, type: TransactionType): string {
  const patterns =
    type === 'expense'
      ? [
          /\b(?:paid|sent|debited.*?)\b(?:to|at)\s+([A-Za-z0-9&'._\-\s]{2,40}?)(?=\s+(?:using|via|from|on|for|ref|upi)|[.,;]|$)/i,
          /\b(?:to|at)\s+([A-Za-z0-9&'._\-\s]{2,40}?)(?=\s+(?:using|via|from|on|for|ref|upi)|[.,;]|$)/i,
          /;\s*([A-Za-z0-9&'._\-\s]{2,40}?)\s+credited\b/i,
        ]
      : [
          /\bfrom\s+([A-Za-z0-9&'._\-\s]{2,40}?)(?=\s+(?:using|via|on|ref|upi)|[.,;]|$)/i,
          /-\s*([A-Za-z0-9&'._\-\s]{2,40})$/,
        ];

  for (const pattern of patterns) {
    const match = rawText.match(pattern);
    if (match && match[1]) {
      const cleaned = cleanMerchantName(match[1]);
      if (cleaned.length >= 2 && !/^(a\/c|acct|account|your|bank)$/i.test(cleaned)) {
        return cleaned;
      }
    }
  }

  if (type === 'income') {
    if (rawText.toLowerCase().includes('salary')) return 'Salary Credit';
    if (rawText.toLowerCase().includes('refund')) return 'Merchant Refund';
    return 'Incoming Transfer';
  }
  return 'Unknown Merchant';
}

export function suggestCategory(
  merchant: string,
  rawText: string,
  type: TransactionType
): { category: string; reason: string; confidence: number } {
  if (type === 'income') {
    return {
      category: 'Others',
      reason: 'Detected incoming credit/income transaction',
      confidence: 0.9,
    };
  }

  const haystack = `${merchant} ${rawText}`.toLowerCase();
  for (const rule of CATEGORY_RULES) {
    const matched = rule.keywords.find((kw) => haystack.includes(kw));
    if (matched) {
      return {
        category: rule.category,
        reason: `Matched merchant/context keyword "${matched.trim()}"`,
        confidence: 0.94,
      };
    }
  }

  return {
    category: 'Others',
    reason: 'No specific merchant rule matched; defaulted to Others',
    confidence: 0.55,
  };
}

export function parsePaymentNotification(
  rawText: string,
  options?: { sourceApp?: string; fallbackDate?: string }
): ParsedNotification {
  const trimmed = rawText.trim();
  if (!trimmed) {
    throw new Error('Notification text cannot be empty.');
  }

  const sourceApp = detectSourceApp(trimmed, options?.sourceApp);
  const type = detectTransactionType(trimmed);
  const amount = extractAmount(trimmed);

  if (amount <= 0) {
    throw new Error(
      'Could not detect a valid transaction amount in the notification text.'
    );
  }

  const merchant = extractMerchant(trimmed, type);
  const date = extractDate(trimmed, options?.fallbackDate);
  const paymentMethod = detectPaymentMethod(trimmed, sourceApp);
  const suggestion = suggestCategory(merchant, trimmed, type);
  const fingerprint = computeNotificationFingerprint(trimmed, date);

  return {
    rawText: trimmed,
    fingerprint,
    sourceApp,
    amount,
    merchant,
    date,
    paymentMethod,
    type,
    suggestedCategory: suggestion.category,
    suggestionReason: suggestion.reason,
    confidence: suggestion.confidence,
  };
}
