package com.numcrunch.tracker.platform

import androidx.compose.runtime.Composable
import app.cash.sqldelight.db.SqlDriver

expect fun createFinanceDriver(): SqlDriver

@Composable
expect fun platformBackHandler(enabled: Boolean, onBack: () -> Unit)

expect suspend fun cloudRequest(
    path: String,
    method: String,
    body: String?,
    accessToken: String?,
): String

expect fun readSecureCloudSession(): String?
expect fun writeSecureCloudSession(value: String?)

expect fun generateSecurePinSalt(): String
expect fun securePinHash(pin: String, salt: String): String

data class AppUpdate(val versionName: String, val apkUrl: String)
expect suspend fun checkForAppUpdate(): AppUpdate?
expect fun openExternalUrl(url: String)

expect suspend fun backupFinanceDatabase(): String
expect suspend fun listFinanceBackups(): List<String>
expect suspend fun restoreFinanceBackup(path: String)
expect suspend fun createFinancialPdf(title: String, lines: List<String>): String
expect suspend fun shareLocalFile(path: String, mimeType: String, title: String)
