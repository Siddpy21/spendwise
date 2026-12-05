import 'dart:convert';
import 'package:http/http.dart' as http;
import 'package:shared_preferences/shared_preferences.dart';
import '../models/payment_models.dart';

class StorageService {
  static const _txKey = 'spendwise_transactions_v1';
  static const _budgetKey = 'spendwise_monthly_budget_v1';
  static const _apiUrlKey = 'spendwise_backend_url_v1';

  static const List<CategoryItem> defaultCategories = [
    CategoryItem(
        id: 'food', name: 'Food & Dining', colorHex: 0xFFC2410C, iconName: 'food'),
    CategoryItem(
        id: 'shop', name: 'Shopping', colorHex: 0xFFBE185D, iconName: 'bag'),
    CategoryItem(
        id: 'travel', name: 'Transportation', colorHex: 0xFF0369A1, iconName: 'car'),
    CategoryItem(
        id: 'fun', name: 'Entertainment', colorHex: 0xFF7C3AED, iconName: 'film'),
    CategoryItem(
        id: 'edu', name: 'Education', colorHex: 0xFF4338CA, iconName: 'cap'),
    CategoryItem(
        id: 'bills',
        name: 'Bills & Utilities',
        colorHex: 0xFFA16207,
        iconName: 'bolt'),
    CategoryItem(
        id: 'health',
        name: 'Healthcare',
        colorHex: 0xFF0F766E,
        iconName: 'heart'),
    CategoryItem(
        id: 'other', name: 'Others', colorHex: 0xFF475569, iconName: 'more'),
  ];

  Future<List<ExpenseTransaction>> loadTransactions() async {
    final prefs = await SharedPreferences.getInstance();
    final raw = prefs.getString(_txKey);
    if (raw == null) return [];
    final list = jsonDecode(raw) as List<dynamic>;
    return list
        .map((e) => ExpenseTransaction.fromJson(Map<String, dynamic>.from(e as Map)))
        .toList();
  }

  Future<void> saveTransactions(List<ExpenseTransaction> items) async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(
      _txKey,
      jsonEncode(items.map((e) => e.toJson()).toList()),
    );
  }

  Future<double> loadMonthlyBudget() async {
    final prefs = await SharedPreferences.getInstance();
    return prefs.getDouble(_budgetKey) ?? 25000;
  }

  Future<void> saveMonthlyBudget(double amount) async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setDouble(_budgetKey, amount);
  }

  Future<String> loadBackendUrl() async {
    final prefs = await SharedPreferences.getInstance();
    return prefs.getString(_apiUrlKey) ?? 'http://10.0.2.2:4000';
  }

  Future<void> saveBackendUrl(String url) async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(_apiUrlKey, url.trim());
  }

  /// Optional sync to the SpendWise Node.js server when reachable on Wi-Fi / emulator.
  Future<void> syncTransactionToServer(ExpenseTransaction tx, String baseUrl) async {
    if (baseUrl.isEmpty) return;
    try {
      final category = defaultCategories.firstWhere(
        (c) => c.id == tx.categoryId,
        orElse: () => defaultCategories.last,
      );
      await http
          .post(
            Uri.parse('$baseUrl/api/transactions'),
            headers: {'Content-Type': 'application/json'},
            body: jsonEncode({
              'title': tx.merchant,
              'amount': tx.amount,
              'date': tx.dateIso,
              'categoryName': category.name,
              'paymentMethod': tx.paymentMethod,
              'type': tx.type,
              'sourceApp': tx.sourceApp,
            }),
          )
          .timeout(const Duration(seconds: 3));
    } catch (_) {
      // Local storage remains authoritative offline.
    }
  }
}
