package dev.intitech.owomida.listener

/**
 * Strict package allowlist + hard in-memory OTP/2FA pre-drop gate.
 * Non-listed apps (WhatsApp, Gmail, Instagram, etc.) are ignored before reading extras.
 */
object BankAllowlist {
    private val PACKAGE_TO_BANK: Map<String, String> = mapOf(
        "team.opay.pay" to "OPay",
        "com.transsnet.palmpay" to "PalmPay",
        "com.moniepoint.business" to "Moniepoint",
        "com.moniepoint.personal" to "Moniepoint",
        "com.kuda.bank" to "Kuda",
        "com.gtbank.gtworldv1" to "GTBank",
        "com.gtbank.mobile" to "GTBank",
        "com.zenithbank.eazymoney" to "Zenith Bank",
        "com.zenithbank.mobile" to "Zenith Bank",
        "com.accessbank.nextgen" to "Access Bank",
        "com.uba.vericash" to "UBA",
        "com.firstbank.firstmobile" to "First Bank",
        "com.fcmb.mobile" to "FCMB",
        "com.stanbicibtc.mobile" to "Stanbic IBTC",
        "com.wema.alat" to "Wema / ALAT",
        // Default SMS apps (bank SMS alerts arrive here)
        "com.google.android.apps.messaging" to "SMS",
        "com.samsung.android.messaging" to "SMS",
        "com.android.mms" to "SMS",
    )

    private val SENSITIVE_OTP_RE = Regex(
        """\b(otp|one[- ]?time|pin|cvv|verification|passcode|login\s+code|auth\s+code|do\s+not\s+share|bvn|token)\b""",
        RegexOption.IGNORE_CASE,
    )

    fun resolveBank(packageName: String): String? = PACKAGE_TO_BANK[packageName]

    /**
     * Hard pre-drop gate: returns true if the notification looks like an OTP/PIN/security code.
     * Matching notifications are discarded in memory before parsing or touching SQLite.
     */
    fun isSensitiveSecurityAlert(text: String): Boolean = SENSITIVE_OTP_RE.containsMatchIn(text)
}
