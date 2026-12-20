package com.numcrunch.tracker.platform

import android.content.Context
import app.cash.sqldelight.db.AfterVersion
import app.cash.sqldelight.db.QueryResult
import app.cash.sqldelight.db.SqlDriver
import app.cash.sqldelight.db.SqlSchema
import app.cash.sqldelight.driver.android.AndroidSqliteDriver

internal object FinanceAndroidContext {
    lateinit var value: Context
}

actual fun createFinanceDriver(): SqlDriver =
    AndroidSqliteDriver(EmptyFinanceSchema, FinanceAndroidContext.value, "finance_tracker.db")

private object EmptyFinanceSchema : SqlSchema<QueryResult.Value<Unit>> {
    override val version: Long = 8
    override fun create(driver: SqlDriver) = QueryResult.Unit
    override fun migrate(driver: SqlDriver, oldVersion: Long, newVersion: Long, vararg callbacks: AfterVersion) = QueryResult.Unit
}
