package com.spendwise.mobile

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification
import io.flutter.plugin.common.EventChannel
import org.json.JSONArray
import org.json.JSONObject

class SpendWiseNotificationListenerService : NotificationListenerService() {

    companion object {
        private const val PREFS_NAME = "spendwise_pending_notifications"
        private const val KEY_QUEUE = "queue"
        private const val CHANNEL_ID = "spendwise_payment_prompts"

        var eventSink: EventChannel.EventSink? = null

        private val WHITELISTED_PACKAGES = setOf(
            "com.google.android.apps.nbu.paisa.user", // Google Pay
            "com.phonepe.app",                        // PhonePe
            "net.one97.paytm",                        // Paytm
            "com.csam.icici.bank.imobile",            // ICICI iMobile
            "com.snapwork.hdfc",                      // HDFC Bank
            "com.sbi.lotusintouch",                   // SBI YONO
            "com.google.android.apps.messaging",      // Google Messages (Bank SMS)
            "com.android.mms"                         // Default SMS
        )

        fun consumePending(context: Context): List<Map<String, String>> {
            val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            val raw = prefs.getString(KEY_QUEUE, "[]") ?: "[]"
            prefs.edit().remove(KEY_QUEUE).apply()

            val arr = JSONArray(raw)
            val out = mutableListOf<Map<String, String>>()
            for (i in 0 until arr.length()) {
                val obj = arr.getJSONObject(i)
                out.add(
                    mapOf(
                        "packageName" to obj.optString("packageName"),
                        "title" to obj.optString("title"),
                        "text" to obj.optString("text")
                    )
                )
            }
            return out
        }
    }

    private val mainHandler = Handler(Looper.getMainLooper())

    override fun onNotificationPosted(sbn: StatusBarNotification?) {
        if (sbn == null) return
        if (sbn.packageName == packageName) return // Ignore SpendWise's own alerts
        if (sbn.packageName !in WHITELISTED_PACKAGES) return

        val extras = sbn.notification.extras
        val title = extras.getString(Notification.EXTRA_TITLE) ?: ""
        val text = extras.getCharSequence(Notification.EXTRA_TEXT)?.toString() ?: ""
        if (text.isBlank()) return

        // Only react if text looks like a monetary transaction
        val hasCurrencyOrAmount = Regex("(₹|rs\\.?|inr|\\$|paid|debited|credited|received)", RegexOption.IGNORE_CASE)
            .containsMatchIn("$title $text")
        if (!hasCurrencyOrAmount) return

        val payload = mapOf(
            "packageName" to sbn.packageName,
            "title" to title,
            "text" to text
        )

        val sink = eventSink
        if (sink != null) {
            mainHandler.post { sink.success(payload) }
        } else {
            enqueuePending(sbn.packageName, title, text)
        }

        postCategorizePromptNotification()
    }

    private fun enqueuePending(pkg: String, title: String, text: String) {
        val prefs = getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        val arr = JSONArray(prefs.getString(KEY_QUEUE, "[]") ?: "[]")
        val item = JSONObject().apply {
            put("packageName", pkg)
            put("title", title)
            put("text", text)
        }
        arr.put(item)
        prefs.edit().putString(KEY_QUEUE, arr.toString()).apply()
    }

    // Keep payment details out of SpendWise's own lock-screen notification.
    private fun postCategorizePromptNotification() {
        val manager = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val channel = NotificationChannel(
                CHANNEL_ID,
                "Payment Categorization Prompts",
                NotificationManager.IMPORTANCE_HIGH
            ).apply {
                description = "Alerts you after a payment to assign a spending category"
            }
            manager.createNotificationChannel(channel)
        }

        val launchIntent = Intent(this, MainActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
        }
        val pendingIntent = PendingIntent.getActivity(
            this,
            0,
            launchIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        @Suppress("DEPRECATION")
        val builder = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            Notification.Builder(this, CHANNEL_ID)
        } else {
            Notification.Builder(this).setPriority(Notification.PRIORITY_HIGH)
        }

        val notification = builder
            .setSmallIcon(android.R.drawable.ic_dialog_info)
            .setContentTitle("SpendWise: New payment detected")
            .setContentText("Open SpendWise to categorize your payment.")
            .setStyle(
                Notification.BigTextStyle()
                    .bigText("Open SpendWise to choose a category for your payment.")
            )
            .setAutoCancel(true)
            .setContentIntent(pendingIntent)
            .build()

        manager.notify((System.currentTimeMillis() % 100000).toInt(), notification)
    }
}
