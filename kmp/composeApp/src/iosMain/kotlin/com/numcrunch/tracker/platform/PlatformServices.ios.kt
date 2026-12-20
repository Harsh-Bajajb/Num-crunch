package com.numcrunch.tracker.platform

import app.cash.sqldelight.db.AfterVersion
import app.cash.sqldelight.db.QueryResult
import app.cash.sqldelight.db.SqlDriver
import app.cash.sqldelight.db.SqlSchema
import app.cash.sqldelight.driver.native.NativeSqliteDriver
import androidx.compose.runtime.Composable

actual fun createFinanceDriver(): SqlDriver = NativeSqliteDriver(EmptyFinanceSchema, "finance_tracker.db")

@Composable
actual fun platformBackHandler(enabled: Boolean, onBack: () -> Unit) = Unit

actual suspend fun cloudRequest(
    path: String,
    method: String,
    body: String?,
    accessToken: String?,
): String = error("Cloud sign-in and sync are not enabled in the paused iOS target.")

actual fun readSecureCloudSession(): String? = null
actual fun writeSecureCloudSession(value: String?) = Unit

actual fun generateSecurePinSalt(): String = error("PIN protection is not available in the paused iOS target.")
actual fun securePinHash(pin: String, salt: String): String = error("PIN protection is not available in the paused iOS target.")
actual suspend fun checkForAppUpdate(): AppUpdate? = null
actual fun openExternalUrl(url: String) = Unit
actual suspend fun backupFinanceDatabase(): String = error("Database backup is not available in the paused iOS target.")
actual suspend fun listFinanceBackups(): List<String> = emptyList()
actual suspend fun restoreFinanceBackup(path: String) = error("Database restore is not available in the paused iOS target.")
actual suspend fun createFinancialPdf(title: String, lines: List<String>): String = error("PDF export is not available in the paused iOS target.")
actual suspend fun shareLocalFile(path: String, mimeType: String, title: String) = error("File sharing is not available in the paused iOS target.")

private object EmptyFinanceSchema : SqlSchema<QueryResult.Value<Unit>> {
    override val version: Long = 8
    override fun create(driver: SqlDriver) = QueryResult.Unit
    override fun migrate(driver: SqlDriver, oldVersion: Long, newVersion: Long, vararg callbacks: AfterVersion) = QueryResult.Unit
}
