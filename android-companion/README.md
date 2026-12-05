# SpendWise Android Companion Integration

Web browsers cannot read Android system notifications due to browser and Android OS sandboxing.

To support real device payment notification detection in production:
1. Build an Android companion app containing `SpendWiseNotificationListenerService.kt` and `AndroidManifest.xml`.
2. Prompt the user to explicitly grant **Notification Access** using `Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS`.
3. Only whitelisted payment app packages (`Google Pay`, `PhonePe`, `Paytm`, major bank apps) are read.
4. Captured notifications are sent via HTTPS POST to `/api/notifications/ingest` with `x-spendwise-secret`.
5. For the course project web demonstration, use the built-in **Smart Detector** simulator in the web UI.
