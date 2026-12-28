package dev.intitech.owomida.listener

import android.app.Activity
import android.content.Intent
import android.graphics.Color
import android.graphics.Typeface
import android.os.Bundle
import android.provider.Settings
import android.widget.Button
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import java.text.NumberFormat
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

/**
 * Minimal single-screen status UI (zero Compose/AppCompat bloat).
 * Shows listener status, OEM battery-kill heartbeat, integer-kobo totals, and JSON export.
 */
class MainActivity : Activity() {
    private lateinit var db: AlertLedgerDb
    private lateinit var statusView: TextView
    private lateinit var statsView: TextView
    private lateinit var heartbeatView: TextView

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        db = AlertLedgerDb(applicationContext)

        val pad = (20 * resources.displayMetrics.density).toInt()
        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(pad, pad * 2, pad, pad)
            setBackgroundColor(Color.parseColor("#0B0E14"))
        }

        root.addView(label("OWOMIDA LISTENER", 12f, "#4ADE80", bold = true))
        root.addView(label("On-device bank alert ledger", 22f, "#F8FAFC", bold = true).apply {
            setPadding(0, 6, 0, 12)
        })
        root.addView(label("Zero INTERNET permission. Zero READ_SMS. OTPs dropped in memory before storage.", 13f, "#94A3B8"))

        statusView = label("", 14f, "#E2E8F0").apply { setPadding(0, 28, 0, 8) }
        statsView = label("", 16f, "#F8FAFC", bold = true).apply { setPadding(0, 8, 0, 8) }
        heartbeatView = label("", 12f, "#94A3B8").apply { setPadding(0, 0, 0, 24) }
        root.addView(statusView)
        root.addView(statsView)
        root.addView(heartbeatView)

        root.addView(actionButton("1. Enable Notification Access") {
            startActivity(Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS))
        })
        root.addView(actionButton("2. Disable Battery Optimization (Tecno/Infinix)") {
            startActivity(Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS))
        })
        root.addView(actionButton("Export JSON to Owomida Web") {
            val json = db.exportAsJson()
            val send = Intent(Intent.ACTION_SEND).apply {
                type = "application/json"
                putExtra(Intent.EXTRA_SUBJECT, "owomida-alerts.json")
                putExtra(Intent.EXTRA_TEXT, json)
            }
            startActivity(Intent.createChooser(send, "Share Owomida JSON"))
        })

        setContentView(ScrollView(this).apply { addView(root) })
    }

    override fun onResume() {
        super.onResume()
        refresh()
    }

    override fun onDestroy() {
        db.close()
        super.onDestroy()
    }

    private fun refresh() {
        val enabled = Settings.Secure.getString(contentResolver, "enabled_notification_listeners")
            ?.contains(packageName) == true
        statusView.text = if (enabled) "Listener: ACTIVE" else "Listener: OFF — tap step 1 below"

        val s = db.summary()
        statsView.text = "${s.count} alerts · Out ${fmtNaira(s.totalOutKobo)} · In ${fmtNaira(s.totalInKobo)}"

        val prefs = getSharedPreferences(OwomidaAlertListenerService.PREFS_NAME, MODE_PRIVATE)
        val lastMs = prefs.getLong(OwomidaAlertListenerService.KEY_LAST_ALERT_MS, 0L)
        val lastBank = prefs.getString(OwomidaAlertListenerService.KEY_LAST_BANK, "") ?: ""
        heartbeatView.text = if (lastMs > 0L) {
            val ts = SimpleDateFormat("dd MMM, HH:mm", Locale.US).format(Date(lastMs))
            "Last alert: $lastBank at $ts"
        } else {
            "Last alert: waiting for next bank notification"
        }
    }

    private fun fmtNaira(kobo: Long): String {
        val nf = NumberFormat.getNumberInstance(Locale("en", "NG")).apply {
            minimumFractionDigits = 2
            maximumFractionDigits = 2
        }
        return "₦${nf.format(kobo / 100.0)}"
    }

    private fun label(text: String, sizeSp: Float, hex: String, bold: Boolean = false) =
        TextView(this).apply {
            this.text = text
            textSize = sizeSp
            setTextColor(Color.parseColor(hex))
            if (bold) typeface = Typeface.DEFAULT_BOLD
        }

    private fun actionButton(text: String, onClick: () -> Unit) =
        Button(this).apply {
            this.text = text
            setOnClickListener { onClick() }
        }
}
