package com.numcrunch.tracker

import android.content.Context
import android.provider.Telephony
import com.numcrunch.tracker.model.ParsedSmsTransaction
import com.numcrunch.tracker.model.SmsCandidate
import com.pennywiseai.parser.core.TransactionType
import com.pennywiseai.parser.core.bank.BankParserFactory
import java.math.BigDecimal
import java.math.RoundingMode
import java.time.Instant
import java.time.ZoneId

internal fun readBankSmsCandidates(context: Context): List<SmsCandidate> {
    val result = mutableListOf<SmsCandidate>()
    val projection = arrayOf("_id", "address", "body", "date")
    context.contentResolver.query(Telephony.Sms.Inbox.CONTENT_URI, projection, null, null, "date DESC")?.use { cursor ->
        val idIndex = cursor.getColumnIndexOrThrow("_id")
        val addressIndex = cursor.getColumnIndexOrThrow("address")
        val bodyIndex = cursor.getColumnIndexOrThrow("body")
        val dateIndex = cursor.getColumnIndexOrThrow("date")
        var scanned = 0
        while (cursor.moveToNext() && scanned < 500) {
            scanned++
            val sender = cursor.getString(addressIndex).orEmpty()
            val body = cursor.getString(bodyIndex).orEmpty()
            val parsed = runCatching { parseBankSms(sender, body) }.getOrNull() ?: continue
            val timestamp = cursor.getLong(dateIndex)
            val date = Instant.ofEpochMilli(timestamp).atZone(ZoneId.systemDefault()).toLocalDate().toString()
            val accountLastFour = Regex("(?i)(?:ending|account|a/c|xx|\\*{2,})\\D{0,8}(\\d{4})").find(body)?.groupValues?.getOrNull(1)
            result += SmsCandidate(
                id = cursor.getString(idIndex),
                amountPaise = parsed.amountPaise,
                isIncome = parsed.isIncome,
                merchant = parsed.merchant.ifBlank { parsed.bankName },
                bankName = parsed.bankName,
                sender = sender,
                date = date,
                accountLastFour = accountLastFour,
            )
        }
    }
    return result
}

internal fun parseBankSms(sender: String, body: String): ParsedSmsTransaction? {
    if (sender.isBlank() || body.isBlank()) return null
    val parsed = BankParserFactory.parse(body, sender, System.currentTimeMillis()) ?: return null
    if (parsed.currency != "INR") return null
    val isIncome = when (parsed.type) {
        TransactionType.INCOME -> true
        TransactionType.EXPENSE -> false
        else -> return null
    }
    val amountPaise = parsed.amount.multiply(BigDecimal(100))
        .setScale(0, RoundingMode.HALF_UP)
        .longValueExact()
    if (amountPaise <= 0) return null
    return ParsedSmsTransaction(
        amountPaise = amountPaise,
        isIncome = isIncome,
        merchant = parsed.merchant.orEmpty(),
        bankName = parsed.bankName,
    )
}
