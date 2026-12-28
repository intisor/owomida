package dev.intitech.owomida.listener

import java.security.MessageDigest
import kotlin.math.roundToLong

data class ParsedAlert(
    val dedupKey: String,
    val bank: String,
    val direction: String, // "debit" | "credit"
    val amountKobo: Long,
    val nipRef: String?,
    val entity: String?,
    val occurredAtMs: Long,
    val sourcePackage: String,
)

/**
 * Pure Kotlin alert parser (zero Android deps -> 100% JUnit testable).
 * Converts Nigerian bank push & SMS alert text into integer-kobo records.
 */
object AlertParser {
    private val AMOUNT_RE = Regex("""(?:₦|NGN\s*|Amt[:\s]*₦?)\s*([\d,]+(?:\.\d{1,2})?)""", RegexOption.IGNORE_CASE)
    private val DEBIT_RE = Regex("""\b(debit|debited|dr\b|sent|paid|withdrawn|withdrawal|purchase|transfer\s+to|you\s+paid)\b""", RegexOption.IGNORE_CASE)
    private val CREDIT_RE = Regex("""\b(credit|credited|cr\b|received|deposit|inflow|transfer\s+from|you\s+received)\b""", RegexOption.IGNORE_CASE)
    private val NIP_REF_RE = Regex("""\b((?:000013|100004|100033)\d{24})\b""")
    private val TO_FROM_RE = Regex("""\b(?:to|from)\s+([A-Z][A-Za-z0-9\s.'&-]{2,40})""", RegexOption.IGNORE_CASE)

    private val BANK_TEXT_HINTS = listOf(
        "OPay" to Regex("""\bopay\b""", RegexOption.IGNORE_CASE),
        "PalmPay" to Regex("""\bpalmpay\b""", RegexOption.IGNORE_CASE),
        "Moniepoint" to Regex("""\bmoniepoint\b""", RegexOption.IGNORE_CASE),
        "Kuda" to Regex("""\bkuda\b""", RegexOption.IGNORE_CASE),
        "GTBank" to Regex("""\b(gtbank|gtb|gtworld|guaranty\s+trust)\b""", RegexOption.IGNORE_CASE),
        "Zenith Bank" to Regex("""\bzenith\b""", RegexOption.IGNORE_CASE),
        "Access Bank" to Regex("""\baccess\s*bank\b""", RegexOption.IGNORE_CASE),
        "UBA" to Regex("""\buba\b""", RegexOption.IGNORE_CASE),
        "First Bank" to Regex("""\bfirst\s*bank|firstmobile\b""", RegexOption.IGNORE_CASE),
        "FCMB" to Regex("""\bfcmb\b""", RegexOption.IGNORE_CASE),
        "Wema / ALAT" to Regex("""\bwema|\balat\b""", RegexOption.IGNORE_CASE),
    )

    fun parse(
        packageName: String,
        title: String,
        body: String,
        occurredAtMs: Long,
    ): ParsedAlert? {
        val bankFromPkg = BankAllowlist.resolveBank(packageName) ?: return null
        val combined = "$title $body".replace(Regex("""\s+"""), " ").trim()
        if (combined.isEmpty()) return null

        // Hard OTP / PIN / 2FA pre-drop gate
        if (BankAllowlist.isSensitiveSecurityAlert(combined)) return null

        val direction = when {
            DEBIT_RE.containsMatchIn(combined) && !CREDIT_RE.containsMatchIn(combined) -> "debit"
            CREDIT_RE.containsMatchIn(combined) && !DEBIT_RE.containsMatchIn(combined) -> "credit"
            DEBIT_RE.containsMatchIn(title) -> "debit"
            CREDIT_RE.containsMatchIn(title) -> "credit"
            else -> return null
        }

        val amountKobo = parseAmountKobo(combined) ?: return null
        if (amountKobo <= 0L) return null

        val bank = if (bankFromPkg == "SMS") {
            BANK_TEXT_HINTS.firstOrNull { (_, re) -> re.containsMatchIn(title) }?.first
                ?: BANK_TEXT_HINTS.firstOrNull { (_, re) -> re.containsMatchIn(body) }?.first
                ?: "SMS Bank"
        } else {
            bankFromPkg
        }

        val nipRef = NIP_REF_RE.find(combined)?.groupValues?.get(1)
        val rawEntity = TO_FROM_RE.find(combined)?.groupValues?.get(1)?.trim()
        val entity = rawEntity
            ?.replace(Regex("""\b(?:on|at|via|ref|bal|balance)\b.*$""", RegexOption.IGNORE_CASE), "")
            ?.trim()
            ?.take(48)
            ?.takeIf { it.length >= 3 }

        val minuteBucket = occurredAtMs / 60_000L
        val dedupSeed = listOf(bank, direction, amountKobo.toString(), nipRef ?: minuteBucket.toString()).joinToString("|")

        return ParsedAlert(
            dedupKey = sha256Hex(dedupSeed),
            bank = bank,
            direction = direction,
            amountKobo = amountKobo,
            nipRef = nipRef,
            entity = entity,
            occurredAtMs = occurredAtMs,
            sourcePackage = packageName,
        )
    }

    internal fun parseAmountKobo(text: String): Long? {
        val m = AMOUNT_RE.find(text) ?: return null
        val cleaned = m.groupValues[1].replace(",", "")
        val parsed = cleaned.toDoubleOrNull() ?: return null
        return (parsed * 100.0).roundToLong()
    }

    private fun sha256Hex(input: String): String {
        val digest = MessageDigest.getInstance("SHA-256").digest(input.toByteArray(Charsets.UTF_8))
        return digest.joinToString("") { "%02x".format(it) }.take(24)
    }
}
