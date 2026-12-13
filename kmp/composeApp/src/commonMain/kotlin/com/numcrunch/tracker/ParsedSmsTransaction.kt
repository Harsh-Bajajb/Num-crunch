package com.numcrunch.tracker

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
