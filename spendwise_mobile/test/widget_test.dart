import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:spendwise_mobile/main.dart';

void main() {
  testWidgets('SpendWise opens dashboard and handles simulated payment modal',
      (WidgetTester tester) async {
    SharedPreferences.setMockInitialValues({});

    await tester.pumpWidget(const SpendWiseMobileApp());
    await tester.pumpAndSettle();

    expect(find.text('SpendWise'), findsOneWidget);
    expect(find.text('Monthly Budget'), findsOneWidget);

    await tester.tap(find.byIcon(Icons.notifications_active_outlined));
    await tester.pumpAndSettle();

    expect(find.text('New Payment Detected!'), findsOneWidget);
    expect(find.text('Starbucks'), findsOneWidget);
    expect(find.text('Confirm & Save'), findsOneWidget);
  });
}
