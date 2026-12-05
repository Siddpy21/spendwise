import '../models/payment_models.dart';

class PaymentNotificationParser {
  static const Map<String, List<String>> _categoryRules = {
    'food': [
      'starbucks',
      'swiggy',
      'zomato',
      'cafe',
      'coffee',
      'restaurant',
      'dominos',
      'kfc',
      'bigbasket',
      'blinkit',
      'zepto',
    ],
    'travel': [
      'uber',
      'ola',
      'rapido',
      'metro',
      'irctc',
      'petrol',
      'fuel',
      'shell',
      'parking',
    ],
    'shop': [
      'amazon',
      'flipkart',
      'myntra',
      'ajio',
      'decathlon',
      'nykaa',
      'croma',
      'dmart',
    ],
    'fun': [
      'netflix',
      'spotify',
      'bookmyshow',
      'pvr',
      'hotstar',
      'prime video',
      'youtube',
    ],
    'edu': [
      'coursera',
      'udemy',
      'college',
      'tuition',
      'book',
      'library',
      'hostel',
    ],
    'bills': [
      'airtel',
      'jio',
      'electricity',
      'bescom',
      'tata power',
      'broadband',
      'wifi',
      'recharge',
    ],
    'health': [
      'apollo',
      'pharmeasy',
      '1mg',
      'pharmacy',
      'hospital',
      'clinic',
      'medical',
    ],
  };

  static ParsedPaymentNotification? parse({
    required String rawText,
    String packageName = '',
    String title = '',
  }) {
    final combined = title.isNotEmpty &&
            !rawText.toLowerCase().contains(title.toLowerCase())
        ? '$title: $rawText'
        : rawText;
    final lower = combined.toLowerCase();

    final amountRegex = RegExp(
      r'(?:₹|rs\.?|inr|\$|€|£)\s*([\d,]+(?:\.\d{1,2})?)',
      caseSensitive: false,
    );
    final amtMatch = amountRegex.firstMatch(combined);
    if (amtMatch == null) return null;

    final amount =
        double.tryParse((amtMatch.group(1) ?? '0').replaceAll(',', '')) ?? 0;
    if (amount <= 0) return null;

    final sourceApp = _detectSource(lower, packageName);
    final isDebit = lower.contains('paid') ||
        lower.contains('debited') ||
        lower.contains('spent') ||
        lower.contains('sent');
    final isCredit = !isDebit &&
        (lower.contains('received') ||
            lower.contains('credited') ||
            lower.contains('salary') ||
            lower.contains('refund'));
    final type = isCredit ? 'income' : 'expense';

    final method = lower.contains('credit card')
        ? 'Credit Card'
        : lower.contains('debit card')
            ? 'Debit Card'
            : lower.contains('wallet')
                ? 'Wallet'
                : lower.contains('net banking')
                    ? 'Net Banking'
                    : 'UPI';

    final merchant = _extractMerchant(combined, type);
    final suggestedCategoryId = _suggestCategory(merchant, lower, type);
    final todayIso = DateTime.now().toIso8601String().substring(0, 10);

    return ParsedPaymentNotification(
      rawText: combined.trim(),
      packageName: packageName,
      sourceApp: sourceApp,
      amount: amount,
      merchant: merchant,
      paymentMethod: method,
      type: type,
      suggestedCategoryId: suggestedCategoryId,
      dateIso: todayIso,
    );
  }

  static String _detectSource(String lower, String packageName) {
    if (packageName.contains('paisa') || lower.contains('google pay')) {
      return 'Google Pay';
    }
    if (packageName.contains('phonepe') || lower.contains('phonepe')) {
      return 'PhonePe';
    }
    if (packageName.contains('paytm') || lower.contains('paytm')) {
      return 'Paytm';
    }
    if (lower.contains('hdfc')) return 'HDFC Bank';
    if (lower.contains('sbi')) return 'SBI Bank';
    if (lower.contains('icici')) return 'ICICI Bank';
    return 'Bank / UPI';
  }

  static String _extractMerchant(String text, String type) {
    final pattern = type == 'expense'
        ? RegExp(
            r'\b(?:to|at)\s+([A-Za-z0-9&._\-\s]{2,36}?)(?=\s+(?:using|via|from|on|for|ref|upi)|[.,;]|$)',
            caseSensitive: false,
          )
        : RegExp(
            r'\bfrom\s+([A-Za-z0-9&._\-\s]{2,36}?)(?=\s+(?:using|via|on|ref|upi)|[.,;]|$)',
            caseSensitive: false,
          );
    final match = pattern.firstMatch(text);
    if (match != null && (match.group(1)?.trim().length ?? 0) >= 2) {
      return match.group(1)!.trim();
    }
    return type == 'income' ? 'Incoming Transfer' : 'Payment Merchant';
  }

  static String _suggestCategory(String merchant, String lower, String type) {
    if (type == 'income') return 'other';
    final hay = '${merchant.toLowerCase()} $lower';
    for (final entry in _categoryRules.entries) {
      if (entry.value.any((kw) => hay.contains(kw))) {
        return entry.key;
      }
    }
    return 'other';
  }
}
