package com.spendwise.companion

import android.app.Notification
import android.content.Context
import android.content.Intent
import android.provider.Settings
import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification
import org.json.JSONObject
import java.io.OutputStreamWriter
import java.net.HttpURLConnection
import java.net.URL
import java.util.concurrent.Executors

/**
 * SpendWise Android Companion NotificationListenerService.
 *
 * Requires explicit user permission via Android Notification Access settings.
 * Standard web browsers cannot access Android notifications directly; this
 * companion service filters only whitelisted payment apps and forwards
 * notification text to POST /api/notifications/ingest.
 */
class SpendWiseNotificationListenerService : NotificationListenerService() {

    private val executor = Executors.newSingleThreadExecutor()

    private val whitelistedPackages = setOf(
        "com.google.android.apps.nbu.paisa.user", // Google Pay
        "com.phonepe.app",                        // PhonePe
        "net.one97.paytm",                        // Paytm
        "com.csam.icici.bank.imobile",            // ICICI iMobile
        "com.snapwork.hdfc",                      // HDFC Bank
        "com.sbi.lotusintouch"                    // SBI YONO
    )

    override fun onNotificationPosted(sbn: StatusBarNotification?) {
        if (sbn == null) return
        if (sbn.packageName !in whitelistedPackages) return

        val extras = sbn.notification.extras
        val title = extras.getString(Notification.EXTRA_TITLE) ?: ""
        val text = extras.getCharSequence(Notification.EXTRA_TEXT)?.toString() ?: ""

        if (text.isBlank()) return

        executor.execute {
            sendToSpendWiseBackend(
                packageName = sbn.packageName,
                title = title,
                text = text
            )
        }
    }

    private fun sendToSpendWiseBackend(
        packageName: String,
        title: String,
        text: String
    ) {
        val backendUrl = "http://10.0.2.2:4000/api/notifications/ingest" // Emulator localhost
        val webhookSecret = "spendwise-dev-webhook-secret"

        val url = URL(backendUrl)
        val conn = (url.openConnection() as HttpURLConnection).apply {
            requestMethod = "POST"
            setRequestProperty("Content-Type", "application/json")
            setRequestProperty("x-spendwise-secret", webhookSecret)
            doOutput = true
            connectTimeout = 5000
            readTimeout = 5000
        }

        val body = JSONObject().apply {
            put("packageName", packageName)
            put("title", title)
            put("text", text)
        }

        OutputStreamWriter(conn.outputStream).use { writer ->
            writer.write(body.toString())
        }
        conn.responseCode
        conn.disconnect()
    }

    companion object {
        fun openNotificationAccessSettings(context: Context) {
            val intent = Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS).apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            context.startActivity(intent)
        }
    }
}
