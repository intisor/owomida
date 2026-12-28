package dev.intitech.owomida.listener

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Test

class AlertParserTest {
    @Test
    fun parsesOpayDebitWithNipRef() {
        val alert = AlertParser.parse(
            packageName = "team.opay.pay",
            title = "Debit Alert",
            body = "You sent ₦4,500.00 to JOHN DOE via NIP 100004261228143015000012345678",
            occurredAtMs = 1_798_416_000_000L,
        )
        assertNotNull(alert)
        assertEquals("OPay", alert!!.bank)
        assertEquals("debit", alert.direction)
        assertEquals(450_000L, alert.amountKobo)
        assertEquals("100004261228143015000012345678", alert.nipRef)
    }

    @Test
    fun parsesSmsCreditAndDetectsBank() {
        val alert = AlertParser.parse(
            packageName = "com.google.android.apps.messaging",
            title = "GTBank",
            body = "Credit Alert: NGN 35,000.50 received from OPay transfer",
            occurredAtMs = 1_798_416_060_000L,
        )
        assertNotNull(alert)
        assertEquals("GTBank", alert!!.bank)
        assertEquals("credit", alert.direction)
        assertEquals(3_500_050L, alert.amountKobo)
    }

    @Test
    fun dropsOtpAndSecurityNotificationsInMemory() {
        val otp = AlertParser.parse(
            packageName = "com.google.android.apps.messaging",
            title = "GTBank",
            body = "Your OTP verification code for ₦5,000.00 debit is 482910. Do not share.",
            occurredAtMs = 1_798_416_120_000L,
        )
        assertNull(otp)
    }

    @Test
    fun ignoresNonBankPackages() {
        val wa = AlertParser.parse(
            packageName = "com.whatsapp",
            title = "Friend",
            body = "I sent ₦10,000.00 debit alert check your app",
            occurredAtMs = 1_798_416_180_000L,
        )
        assertNull(wa)
    }
}
