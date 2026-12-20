package com.numcrunch.tracker

import android.Manifest
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.compose.setContent
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.platform.LocalContext
import com.numcrunch.tracker.model.SmsCandidate
import com.numcrunch.tracker.platform.FinanceAndroidContext

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        FinanceAndroidContext.value = applicationContext
        setContent { SmsAwareApp() }
    }
}

@Composable
private fun SmsAwareApp() {
    val context = LocalContext.current
    var candidates by remember { mutableStateOf(emptyList<SmsCandidate>()) }
    var message by remember { mutableStateOf("") }
    val permission = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
        if (granted) {
            candidates = readBankSmsCandidates(context)
            message = "Found ${candidates.size} supported bank transaction messages."
        } else {
            message = "SMS permission is needed to scan bank messages. You can still paste a message manually."
        }
    }
    App(
        smsParser = ::parseBankSms,
        smsCandidates = candidates,
        smsScanMessage = message,
        onRequestSmsScan = { permission.launch(Manifest.permission.READ_SMS) },
    )
}
