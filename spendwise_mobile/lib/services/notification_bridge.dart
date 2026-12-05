import 'dart:async';
import 'package:flutter/services.dart';

class RawNotificationEvent {
  final String packageName;
  final String title;
  final String text;

  const RawNotificationEvent({
    required this.packageName,
    required this.title,
    required this.text,
  });
}

/// Bridges Dart UI with the native Android NotificationListenerService.
class AndroidNotificationBridge {
  static const MethodChannel _method =
      MethodChannel('com.spendwise.mobile/notifications');
  static const EventChannel _events =
      EventChannel('com.spendwise.mobile/notification_stream');

  static Future<bool> isListenerEnabled() async {
    try {
      final result = await _method.invokeMethod<bool>('isNotificationAccessGranted');
      return result ?? false;
    } on MissingPluginException {
      return false;
    } on PlatformException {
      return false;
    }
  }

  static Future<void> openNotificationSettings() async {
    try {
      await _method.invokeMethod('openNotificationSettings');
    } on MissingPluginException {
      // Ignore on non-Android/test environments
    } on PlatformException {
      // Ignore if settings activity unavailable
    }
  }

  static Future<List<RawNotificationEvent>> consumePendingNotifications() async {
    try {
      final list = await _method.invokeMethod<List<dynamic>>('consumePending');
      if (list == null) return [];
      return list.map((item) {
        final map = Map<String, dynamic>.from(item as Map);
        return RawNotificationEvent(
          packageName: map['packageName']?.toString() ?? '',
          title: map['title']?.toString() ?? '',
          text: map['text']?.toString() ?? '',
        );
      }).toList();
    } on MissingPluginException {
      return [];
    } on PlatformException {
      return [];
    }
  }

  static Stream<RawNotificationEvent> listen() {
    return _events
        .receiveBroadcastStream()
        .handleError((_) {})
        .map((event) {
      final map = Map<String, dynamic>.from(event as Map);
      return RawNotificationEvent(
        packageName: map['packageName']?.toString() ?? '',
        title: map['title']?.toString() ?? '',
        text: map['text']?.toString() ?? '',
      );
    });
  }
}
