package dev.intitech.owomida.listener

import android.app.Notification
import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification

/**
 * Passive bank alert listener modeled after Tazun's NotificationListenerService.
 * Zero network calls, zero READ_SMS, strict allowlist + in-memory OTP drop gate.
 */
class OwomidaAlertListenerService : NotificationListenerService() {
    private lateinit var db: AlertLedgerDb

    override fun onCreate() {
        super.onCreate()
        db = AlertLedgerDb(applicationContext)
    }

    override fun onNotificationPosted(sbn: StatusBarNotification?) {
        sbn ?: return
        val pkg = sbn.packageName ?: return
        if (BankAllowlist.resolveBank(pkg) == null) return

        val extras = sbn.notification?.extras ?: return
        val title = extras.getCharSequence(Notification.EXTRA_TITLE)?.toString().orEmpty()
        val body = extras.getCharSequence(Notification.EXTRA_BIG_TEXT)?.toString()
            ?: extras.getCharSequence(Notification.EXTRA_TEXT)?.toString().orEmpty()

        val parsed = AlertParser.parse(
            packageName = pkg,
            title = title,
            body = body,
            occurredAtMs = sbn.postTime,
        ) ?: return

        if (db.insert(parsed)) {
            getSharedPreferences(PREFS_NAME, MODE_PRIVATE)
                .edit()
                .putLong(KEY_LAST_ALERT_MS, parsed.occurredAtMs)
                .putString(KEY_LAST_BANK, parsed.bank)
                .apply()
        }
    }

    override fun onDestroy() {
        db.close()
        super.onDestroy()
    }

    companion object {
        const val PREFS_NAME = "owomida_listener_prefs"
        const val KEY_LAST_ALERT_MS = "last_alert_ms"
        const val KEY_LAST_BANK = "last_bank"
    }
}
