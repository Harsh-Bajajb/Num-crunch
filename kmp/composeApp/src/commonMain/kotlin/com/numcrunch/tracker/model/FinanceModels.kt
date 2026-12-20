package com.numcrunch.tracker.model

import androidx.compose.ui.graphics.Color

data class AccountRecord(
    val id: String,
    val name: String,
    val type: String,
    val openingBalancePaise: Long,
    val color: String,
    val currentBalancePaise: Long,
    val transactionCount: Long,
)

data class CategoryRecord(
    val id: String,
    val name: String,
    val type: String,
    val color: String,
    val system: Boolean,
)

data class TransactionRecord(
    val id: String,
    val type: String,
    val amountPaise: Long,
    val accountId: String,
    val toAccountId: String?,
    val categoryId: String?,
    val date: String,
    val note: String?,
    val purpose: String?,
    val peopleCount: Long?,
    val accountName: String,
    val accountColor: String,
    val destinationName: String?,
    val categoryName: String?,
    val categoryColor: String?,
)

data class SummaryRecord(
    val income: Long,
    val expense: Long,
    val transfers: Long,
    val count: Long,
)

data class BreakdownRecord(
    val name: String,
    val color: String,
    val total: Long,
    val count: Long,
)

data class DailyRecord(
    val date: String,
    val income: Long,
    val expense: Long,
)

data class QueuedSyncChange(
    val changeId: Long,
    val entity: String,
    val recordId: String,
    val operation: String,
    val baseRevision: Long,
    val payload: String,
)

data class SyncConflictRecord(
    val entity: String,
    val recordId: String,
    val serverRevision: Long,
    val localPayload: String,
    val serverPayload: String,
    val localOperation: String = "upsert",
)

data class FinanceAccount(
    val id: String,
    val name: String,
    val kind: String,
    val openingPaise: Long,
    val currentPaise: Long,
    val color: Color,
    val transactionCount: Int,
)

data class FinanceTransaction(
    val id: String,
    val type: String,
    val title: String,
    val category: String,
    val categoryId: String?,
    val amountPaise: Long,
    val accountId: String,
    val date: String,
    val isIncome: Boolean,
    val account: String = "Everyday account",
    val note: String? = null,
    val toAccountId: String? = null,
    val purpose: String? = null,
    val peopleCount: Int? = null,
)

data class FinanceCategory(
    val id: String,
    val name: String,
    val type: String,
    val color: Color,
    val system: Boolean,
)

data class ParsedSmsTransaction(
    val amountPaise: Long,
    val isIncome: Boolean,
    val merchant: String,
    val bankName: String,
)

data class SmsCandidate(
    val id: String,
    val amountPaise: Long,
    val isIncome: Boolean,
    val merchant: String,
    val bankName: String,
    val sender: String,
    val date: String,
    val accountLastFour: String? = null,
)
