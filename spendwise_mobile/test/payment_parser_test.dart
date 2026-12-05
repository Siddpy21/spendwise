import 'package:flutter_test/flutter_test.dart';
import 'package:spendwise_mobile/services/payment_parser.dart';

void main() {
  test('Parses Google Pay UPI payment and suggests Food & Dining', () {
    final parsed = PaymentNotificationParser.parse(
      rawText: 'Google Pay: You paid ₹450 to Starbucks using UPI.',
      packageName: 'com.google.android.apps.nbu.paisa.user',
    );

    expect(parsed, isNotNull);
    expect(parsed!.amount, 450);
    expect(parsed.merchant, 'Starbucks');
    expect(parsed.sourceApp, 'Google Pay');
    expect(parsed.paymentMethod, 'UPI');
    expect(parsed.suggestedCategoryId, 'food');
  });

  test('Parses PhonePe and Bank SMS formats', () {
    final phonePe = PaymentNotificationParser.parse(
      rawText: 'PhonePe: Paid ₹1,250 to Swiggy via UPI Ref 432198',
      packageName: 'com.phonepe.app',
    );
    expect(phonePe!.amount, 1250);
    expect(phonePe.merchant, 'Swiggy');
    expect(phonePe.suggestedCategoryId, 'food');

    final sbi = PaymentNotificationParser.parse(
      rawText: 'SBI: INR 15,000.00 credited to A/c X1234 - Salary',
    );
    expect(sbi!.type, 'income');
    expect(sbi.amount, 15000);
  });
}
