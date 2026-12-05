class CategoryItem {
  final String id;
  final String name;
  final int colorHex;
  final String iconName;
  final double budgetLimit;

  const CategoryItem({
    required this.id,
    required this.name,
    required this.colorHex,
    required this.iconName,
    this.budgetLimit = 0,
  });

  Map<String, dynamic> toJson() => {
        'id': id,
        'name': name,
        'colorHex': colorHex,
        'iconName': iconName,
        'budgetLimit': budgetLimit,
      };

  factory CategoryItem.fromJson(Map<String, dynamic> json) => CategoryItem(
        id: json['id'] as String,
        name: json['name'] as String,
        colorHex: json['colorHex'] as int,
        iconName: json['iconName'] as String,
        budgetLimit: (json['budgetLimit'] as num?)?.toDouble() ?? 0,
      );
}

class ExpenseTransaction {
  final String id;
  final String merchant;
  final double amount;
  final String categoryId;
  final String paymentMethod;
  final String sourceApp;
  final String type; // 'expense' or 'income'
  final String dateIso;

  const ExpenseTransaction({
    required this.id,
    required this.merchant,
    required this.amount,
    required this.categoryId,
    required this.paymentMethod,
    required this.sourceApp,
    required this.type,
    required this.dateIso,
  });

  Map<String, dynamic> toJson() => {
        'id': id,
        'merchant': merchant,
        'amount': amount,
        'categoryId': categoryId,
        'paymentMethod': paymentMethod,
        'sourceApp': sourceApp,
        'type': type,
        'dateIso': dateIso,
      };

  factory ExpenseTransaction.fromJson(Map<String, dynamic> json) =>
      ExpenseTransaction(
        id: json['id'] as String,
        merchant: json['merchant'] as String,
        amount: (json['amount'] as num).toDouble(),
        categoryId: json['categoryId'] as String,
        paymentMethod: json['paymentMethod'] as String,
        sourceApp: json['sourceApp'] as String? ?? 'Manual',
        type: json['type'] as String? ?? 'expense',
        dateIso: json['dateIso'] as String,
      );
}

class ParsedPaymentNotification {
  final String rawText;
  final String packageName;
  final String sourceApp;
  final double amount;
  final String merchant;
  final String paymentMethod;
  final String type;
  final String suggestedCategoryId;
  final String dateIso;

  const ParsedPaymentNotification({
    required this.rawText,
    required this.packageName,
    required this.sourceApp,
    required this.amount,
    required this.merchant,
    required this.paymentMethod,
    required this.type,
    required this.suggestedCategoryId,
    required this.dateIso,
  });
}
