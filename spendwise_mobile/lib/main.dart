import 'dart:async';
import 'package:flutter/material.dart';
import 'package:intl/intl.dart';
import 'models/payment_models.dart';
import 'services/notification_bridge.dart';
import 'services/payment_parser.dart';
import 'services/storage_service.dart';

void main() {
  runApp(const SpendWiseMobileApp());
}

class SpendWiseMobileApp extends StatefulWidget {
  const SpendWiseMobileApp({super.key});

  @override
  State<SpendWiseMobileApp> createState() => _SpendWiseMobileAppState();
}

class _SpendWiseMobileAppState extends State<SpendWiseMobileApp> {
  bool _isDark = true;

  @override
  Widget build(BuildContext context) {
    final bg = _isDark ? const Color(0xFF0B0F1E) : const Color(0xFFF7F8FC);
    final surface = _isDark ? const Color(0xFF141A2E) : Colors.white;

    return MaterialApp(
      debugShowCheckedModeBanner: false,
      title: 'SpendWise',
      theme: ThemeData(
        brightness: _isDark ? Brightness.dark : Brightness.light,
        scaffoldBackgroundColor: bg,
        cardColor: surface,
        colorSchemeSeed: const Color(0xFF4F46E5),
        useMaterial3: true,
      ),
      home: SpendWiseHome(
        isDark: _isDark,
        onToggleDark: () => setState(() => _isDark = !_isDark),
      ),
    );
  }
}

class SpendWiseHome extends StatefulWidget {
  final bool isDark;
  final VoidCallback onToggleDark;

  const SpendWiseHome({
    super.key,
    required this.isDark,
    required this.onToggleDark,
  });

  @override
  State<SpendWiseHome> createState() => _SpendWiseHomeState();
}

class _SpendWiseHomeState extends State<SpendWiseHome>
    with WidgetsBindingObserver {
  final StorageService _storage = StorageService();
  int _tabIndex = 0;

  List<ExpenseTransaction> _transactions = [];
  double _monthlyBudget = 25000;
  String _backendUrl = 'http://10.0.2.2:4000';
  bool _listenerEnabled = false;
  StreamSubscription<RawNotificationEvent>? _sub;
  ParsedPaymentNotification? _activePrompt;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    _bootstrap();
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    _sub?.cancel();
    super.dispose();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed) {
      _checkPermissionAndPending();
    }
  }

  Future<void> _bootstrap() async {
    final txs = await _storage.loadTransactions();
    final budget = await _storage.loadMonthlyBudget();
    final url = await _storage.loadBackendUrl();
    if (!mounted) return;
    setState(() {
      _transactions = txs;
      _monthlyBudget = budget;
      _backendUrl = url;
    });
    await _checkPermissionAndPending();
    _sub = AndroidNotificationBridge.listen().listen(_handleRawNotification);
  }

  Future<void> _checkPermissionAndPending() async {
    final enabled = await AndroidNotificationBridge.isListenerEnabled();
    final pending = await AndroidNotificationBridge.consumePendingNotifications();
    if (!mounted) return;
    setState(() => _listenerEnabled = enabled);
    if (pending.isNotEmpty) {
      _handleRawNotification(pending.first);
    }
  }

  void _handleRawNotification(RawNotificationEvent evt) {
    final parsed = PaymentNotificationParser.parse(
      rawText: evt.text,
      packageName: evt.packageName,
      title: evt.title,
    );
    if (parsed == null || !mounted) return;
    setState(() => _activePrompt = parsed);
    _showCategorizeSheet(parsed);
  }

  Future<void> _showCategorizeSheet(ParsedPaymentNotification parsed) async {
    String pickedCategoryId = parsed.suggestedCategoryId;
    final isDark = widget.isDark;

    await showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      backgroundColor: isDark ? const Color(0xFF141A2E) : Colors.white,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
      ),
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setModalState) => Padding(
          padding: const EdgeInsets.fromLTRB(20, 20, 20, 28),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text(
                'New Payment Detected!',
                style: TextStyle(
                  fontSize: 20,
                  fontWeight: FontWeight.w800,
                  color: isDark
                      ? const Color(0xFFF1F3FC)
                      : const Color(0xFF0F1B4C),
                ),
              ),
              const SizedBox(height: 4),
              Text(
                'Where should we categorize this ${parsed.type}?',
                style: TextStyle(
                  color: isDark
                      ? const Color(0xFFA3ACC8)
                      : const Color(0xFF566079),
                ),
              ),
              const SizedBox(height: 16),
              Container(
                padding: const EdgeInsets.all(14),
                decoration: BoxDecoration(
                  color: isDark
                      ? const Color(0xFF1C233B)
                      : const Color(0xFFF4F5FA),
                  borderRadius: BorderRadius.circular(14),
                ),
                child: Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(parsed.merchant,
                            style: const TextStyle(
                                fontWeight: FontWeight.w700, fontSize: 16)),
                        Text('${parsed.sourceApp} · ${parsed.paymentMethod}',
                            style: TextStyle(
                              fontSize: 12,
                              color: isDark
                                  ? const Color(0xFFA3ACC8)
                                  : const Color(0xFF566079),
                            )),
                      ],
                    ),
                    Text(
                      '₹${parsed.amount.toStringAsFixed(0)}',
                      style: const TextStyle(
                          fontSize: 24, fontWeight: FontWeight.w800),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 14),
              Wrap(
                spacing: 8,
                runSpacing: 8,
                children: StorageService.defaultCategories.map((cat) {
                  final selected = cat.id == pickedCategoryId;
                  return ChoiceChip(
                    label: Text(cat.name),
                    selected: selected,
                    selectedColor: const Color(0xFF4F46E5),
                    labelStyle: TextStyle(
                      color: selected ? Colors.white : null,
                      fontWeight: FontWeight.w600,
                    ),
                    onSelected: (_) =>
                        setModalState(() => pickedCategoryId = cat.id),
                  );
                }).toList(),
              ),
              const SizedBox(height: 18),
              Row(
                children: [
                  Expanded(
                    child: OutlinedButton(
                      onPressed: () => Navigator.pop(ctx),
                      child: const Text('Ignore'),
                    ),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    flex: 2,
                    child: ElevatedButton(
                      style: ElevatedButton.styleFrom(
                        backgroundColor: const Color(0xFF4F46E5),
                        foregroundColor: Colors.white,
                      ),
                      onPressed: () async {
                        final tx = ExpenseTransaction(
                          id: DateTime.now().millisecondsSinceEpoch.toString(),
                          merchant: parsed.merchant,
                          amount: parsed.amount,
                          categoryId: pickedCategoryId,
                          paymentMethod: parsed.paymentMethod,
                          sourceApp: parsed.sourceApp,
                          type: parsed.type,
                          dateIso: parsed.dateIso,
                        );
                        final next = [tx, ..._transactions];
                        await _storage.saveTransactions(next);
                        await _storage.syncTransactionToServer(tx, _backendUrl);
                        if (!mounted) return;
                        setState(() {
                          _transactions = next;
                          _activePrompt = null;
                        });
                        if (ctx.mounted) Navigator.pop(ctx);
                      },
                      child: const Text('Confirm & Save'),
                    ),
                  ),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final surface = widget.isDark ? const Color(0xFF141A2E) : Colors.white;
    final totalExpense = _transactions
        .where((t) => t.type == 'expense')
        .fold<double>(0, (s, t) => s + t.amount);
    final remaining = _monthlyBudget - totalExpense;
    final fmt =
        NumberFormat.currency(locale: 'en_IN', symbol: '₹', decimalDigits: 0);

    return Scaffold(
      appBar: AppBar(
        backgroundColor: surface,
        title: const Text('SpendWise',
            style: TextStyle(fontWeight: FontWeight.w800)),
        actions: [
          IconButton(
            icon: Icon(widget.isDark ? Icons.light_mode : Icons.dark_mode),
            onPressed: widget.onToggleDark,
          ),
          IconButton(
            icon: const Icon(Icons.notifications_active_outlined),
            tooltip: 'Simulate payment notification',
            onPressed: () {
              _handleRawNotification(const RawNotificationEvent(
                packageName: 'com.google.android.apps.nbu.paisa.user',
                title: 'Google Pay',
                text: 'You paid ₹450 to Starbucks using UPI.',
              ));
            },
          ),
        ],
      ),
      body: IndexedStack(
        index: _tabIndex,
        children: [
          // Dashboard Tab
          ListView(
            padding: const EdgeInsets.all(16),
            children: [
              if (!_listenerEnabled)
                Card(
                  color: const Color(0xFF222E6B),
                  child: ListTile(
                    title: const Text(
                      'Enable Notification Access',
                      style: TextStyle(
                          color: Colors.white, fontWeight: FontWeight.bold),
                    ),
                    subtitle: const Text(
                      'Allow SpendWise to read Google Pay, PhonePe, Paytm & Bank alerts automatically.',
                      style: TextStyle(color: Color(0xFFC7D2FE)),
                    ),
                    trailing: ElevatedButton(
                      onPressed:
                          AndroidNotificationBridge.openNotificationSettings,
                      child: const Text('Enable'),
                    ),
                  ),
                ),
              const SizedBox(height: 12),
              Row(
                children: [
                  Expanded(
                    child: _StatCard(
                      title: 'Monthly Budget',
                      value: fmt.format(_monthlyBudget),
                      navy: true,
                    ),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: _StatCard(
                      title: 'Total Spent',
                      value: fmt.format(totalExpense),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 12),
              _StatCard(
                title: 'Remaining Balance',
                value: fmt.format(remaining),
              ),
              const SizedBox(height: 18),
              const Text('Recent Transactions',
                  style: TextStyle(fontSize: 16, fontWeight: FontWeight.bold)),
              const SizedBox(height: 8),
              if (_transactions.isEmpty)
                const Padding(
                  padding: EdgeInsets.all(24),
                  child: Center(
                      child: Text(
                          'No transactions yet. Tap the bell icon to simulate a payment.')),
                )
              else
                ..._transactions.take(8).map((tx) {
                  final cat = StorageService.defaultCategories.firstWhere(
                    (c) => c.id == tx.categoryId,
                    orElse: () => StorageService.defaultCategories.last,
                  );
                  return Card(
                    child: ListTile(
                      leading: CircleAvatar(
                        backgroundColor: Color(cat.colorHex).withAlpha(50),
                        child: Icon(Icons.receipt_long,
                            color: Color(cat.colorHex)),
                      ),
                      title: Text(tx.merchant,
                          style: const TextStyle(fontWeight: FontWeight.w600)),
                      subtitle: Text(
                          '${cat.name} · ${tx.paymentMethod} · ${tx.dateIso}'),
                      trailing: Text(
                        '${tx.type == 'income' ? '+' : '-'}${fmt.format(tx.amount)}',
                        style: TextStyle(
                          fontWeight: FontWeight.bold,
                          color: tx.type == 'income'
                              ? const Color(0xFF34D399)
                              : null,
                        ),
                      ),
                    ),
                  );
                }),
            ],
          ),
          // Smart Detection Tab
          ListView(
            padding: const EdgeInsets.all(16),
            children: [
              Card(
                child: Padding(
                  padding: const EdgeInsets.all(16),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      const Text('Android Notification Listener',
                          style: TextStyle(
                              fontSize: 16, fontWeight: FontWeight.bold)),
                      const SizedBox(height: 6),
                      Text(_listenerEnabled
                          ? 'Active — listening to Google Pay, PhonePe, Paytm, and Bank alerts.'
                          : 'Permission required to detect real device payment alerts.'),
                      const SizedBox(height: 12),
                      ElevatedButton(
                        onPressed:
                            AndroidNotificationBridge.openNotificationSettings,
                        child: const Text('Open Android Notification Access'),
                      ),
                      const SizedBox(height: 8),
                      OutlinedButton(
                        onPressed: () {
                          _handleRawNotification(const RawNotificationEvent(
                            packageName: 'com.phonepe.app',
                            title: 'PhonePe',
                            text: 'Paid ₹1,250 to Swiggy via UPI Ref 432198',
                          ));
                        },
                        child:
                            const Text('Simulate PhonePe ₹1,250 Swiggy Alert'),
                      ),
                    ],
                  ),
                ),
              ),
              if (_activePrompt != null)
                Padding(
                  padding: const EdgeInsets.only(top: 12),
                  child: Card(
                    child: ListTile(
                      title: Text('Pending: ${_activePrompt!.merchant}'),
                      subtitle: Text('₹${_activePrompt!.amount}'),
                      trailing: ElevatedButton(
                        onPressed: () => _showCategorizeSheet(_activePrompt!),
                        child: const Text('Categorize'),
                      ),
                    ),
                  ),
                ),
            ],
          ),
        ],
      ),
      bottomNavigationBar: NavigationBar(
        selectedIndex: _tabIndex,
        onDestinationSelected: (idx) => setState(() => _tabIndex = idx),
        destinations: const [
          NavigationDestination(
              icon: Icon(Icons.dashboard), label: 'Dashboard'),
          NavigationDestination(icon: Icon(Icons.sensors), label: 'Detect'),
        ],
      ),
    );
  }
}

class _StatCard extends StatelessWidget {
  final String title;
  final String value;
  final bool navy;

  const _StatCard({
    required this.title,
    required this.value,
    this.navy = false,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: navy ? const Color(0xFF222E6B) : Theme.of(context).cardColor,
        borderRadius: BorderRadius.circular(18),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(title,
              style: TextStyle(
                fontSize: 12,
                color: navy ? const Color(0xFFC7D2FE) : null,
              )),
          const SizedBox(height: 6),
          Text(value,
              style: TextStyle(
                fontSize: 22,
                fontWeight: FontWeight.w800,
                color: navy ? Colors.white : null,
              )),
        ],
      ),
    );
  }
}
