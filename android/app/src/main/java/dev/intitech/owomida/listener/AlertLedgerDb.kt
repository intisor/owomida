package dev.intitech.owomida.listener

import android.content.ContentValues
import android.content.Context
import android.database.sqlite.SQLiteDatabase
import android.database.sqlite.SQLiteOpenHelper
import org.json.JSONArray
import org.json.JSONObject

data class LedgerSummary(
    val count: Int,
    val totalInKobo: Long,
    val totalOutKobo: Long,
)

/**
 * Lightweight SQLite WAL store for captured bank alerts (zero Room overhead).
 * Deduplicates by unique dedup_key (NIP ref or minute-bucket amount signature).
 */
class AlertLedgerDb(context: Context) : SQLiteOpenHelper(context, DB_NAME, null, DB_VERSION) {
    override fun onConfigure(db: SQLiteDatabase) {
        super.onConfigure(db)
        db.enableWriteAheadLogging()
    }

    override fun onCreate(db: SQLiteDatabase) {
        db.execSQL(
            """
            CREATE TABLE IF NOT EXISTS alerts (
                dedup_key TEXT PRIMARY KEY,
                bank TEXT NOT NULL,
                direction TEXT NOT NULL,
                amount_kobo INTEGER NOT NULL,
                nip_ref TEXT,
                entity TEXT,
                occurred_at_ms INTEGER NOT NULL,
                source_package TEXT NOT NULL
            )
            """.trimIndent(),
        )
        db.execSQL("CREATE INDEX IF NOT EXISTS idx_alerts_time ON alerts(occurred_at_ms DESC)")
    }

    override fun onUpgrade(db: SQLiteDatabase, oldVersion: Int, newVersion: Int) {
        // Additive migrations only in future versions
    }

    fun insert(alert: ParsedAlert): Boolean {
        val values = ContentValues().apply {
            put("dedup_key", alert.dedupKey)
            put("bank", alert.bank)
            put("direction", alert.direction)
            put("amount_kobo", alert.amountKobo)
            put("nip_ref", alert.nipRef)
            put("entity", alert.entity)
            put("occurred_at_ms", alert.occurredAtMs)
            put("source_package", alert.sourcePackage)
        }
        val rowId = writableDatabase.insertWithOnConflict(
            "alerts",
            null,
            values,
            SQLiteDatabase.CONFLICT_IGNORE,
        )
        return rowId != -1L
    }

    fun summary(): LedgerSummary {
        var count = 0
        var totalIn = 0L
        var totalOut = 0L
        readableDatabase.rawQuery(
            "SELECT direction, COUNT(*), COALESCE(SUM(amount_kobo), 0) FROM alerts GROUP BY direction",
            null,
        ).use { c ->
            while (c.moveToNext()) {
                val dir = c.getString(0)
                val n = c.getInt(1)
                val sum = c.getLong(2)
                count += n
                if (dir == "credit") totalIn += sum else totalOut += sum
            }
        }
        return LedgerSummary(count, totalIn, totalOut)
    }

    fun exportAsJson(): String {
        val arr = JSONArray()
        readableDatabase.rawQuery(
            "SELECT dedup_key, bank, direction, amount_kobo, nip_ref, entity, occurred_at_ms, source_package FROM alerts ORDER BY occurred_at_ms DESC",
            null,
        ).use { c ->
            while (c.moveToNext()) {
                val obj = JSONObject().apply {
                    put("id", c.getString(0))
                    put("bank", c.getString(1))
                    put("direction", c.getString(2))
                    put("amountKobo", c.getLong(3))
                    put("nipRef", if (c.isNull(4)) JSONObject.NULL else c.getString(4))
                    put("entity", if (c.isNull(5)) JSONObject.NULL else c.getString(5))
                    put("occurredAtMs", c.getLong(6))
                    put("sourcePackage", c.getString(7))
                }
                arr.put(obj)
            }
        }
        return JSONObject()
            .put("source", "owomida-android-listener")
            .put("version", "0.1.0")
            .put("transactions", arr)
            .toString(2)
    }

    companion object {
        private const val DB_NAME = "owomida_alerts.db"
        private const val DB_VERSION = 1
    }
}
