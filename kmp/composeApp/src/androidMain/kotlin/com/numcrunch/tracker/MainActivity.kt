package com.numcrunch.tracker

import android.Manifest
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.platform.LocalContext
import android.os.Bundle
import android.provider.Telephony
import com.pennywiseai.parser.core.TransactionType
import com.pennywiseai.parser.core.bank.BankParserFactory
import java.math.RoundingMode

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        FinanceAndroidContext.value = applicationContext
        setContent { SmsAwareApp() }
    }
}

@Composable
private fun SmsAwareApp() {
    val context=LocalContext.current
    var candidates by remember { mutableStateOf(emptyList<SmsCandidate>()) }
    var message by remember { mutableStateOf("") }
    val permission=rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
        if(granted) { candidates=readBankSmsCandidates(context);message="Found ${candidates.size} supported bank transaction messages." }
        else message="SMS permission is needed to scan bank messages. You can still paste a message manually."
    }
    App(
        smsParser=::parseBankSms,
        smsCandidates=candidates,
        smsScanMessage=message,
        onRequestSmsScan={ permission.launch(Manifest.permission.READ_SMS) },
    )
}

private fun readBankSmsCandidates(context:android.content.Context):List<SmsCandidate> {
    val result=mutableListOf<SmsCandidate>()
    val projection=arrayOf("_id","address","body","date")
    context.contentResolver.query(Telephony.Sms.Inbox.CONTENT_URI,projection,null,null,"date DESC")?.use { cursor ->
        val idIndex=cursor.getColumnIndexOrThrow("_id")
        val addressIndex=cursor.getColumnIndexOrThrow("address")
        val bodyIndex=cursor.getColumnIndexOrThrow("body")
        val dateIndex=cursor.getColumnIndexOrThrow("date")
        var scanned=0
        while(cursor.moveToNext() && scanned<500) {
            scanned++
            val sender=cursor.getString(addressIndex).orEmpty()
            val body=cursor.getString(bodyIndex).orEmpty()
            val parsed=runCatching { parseBankSms(sender,body) }.getOrNull() ?: continue
            val timestamp=cursor.getLong(dateIndex)
            val date=java.time.Instant.ofEpochMilli(timestamp).atZone(java.time.ZoneId.systemDefault()).toLocalDate().toString()
            val accountLastFour=Regex("(?i)(?:ending|account|a/c|xx|\\*{2,})\\D{0,8}(\\d{4})").find(body)?.groupValues?.getOrNull(1)
            result+=SmsCandidate(cursor.getString(idIndex),parsed.amountPaise,parsed.isIncome,parsed.merchant.ifBlank { parsed.bankName },parsed.bankName,sender,date,accountLastFour)
        }
    }
    return result
}

private fun parseBankSms(sender: String, body: String): ParsedSmsTransaction? {
    if (sender.isBlank() || body.isBlank()) return null
    val parsed = BankParserFactory.parse(body, sender, System.currentTimeMillis()) ?: return null
    if (parsed.currency != "INR") return null
    val isIncome = when (parsed.type) {
        TransactionType.INCOME -> true
        TransactionType.EXPENSE -> false
        else -> return null
    }
    val amountPaise = parsed.amount.multiply(java.math.BigDecimal(100))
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
