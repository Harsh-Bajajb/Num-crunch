@file:OptIn(kotlin.time.ExperimentalTime::class)

package com.numcrunch.tracker.util

import androidx.compose.ui.graphics.Color
import com.numcrunch.tracker.model.FinanceAccount
import com.numcrunch.tracker.model.FinanceCategory
import com.numcrunch.tracker.model.SmsCandidate
import com.numcrunch.tracker.ui.theme.Ui

fun formatRupees(paise: Long): String {
    val negative = paise < 0
    // Divide before taking the magnitude so even Long.MIN_VALUE remains safe.
    val rupees = paise / 100
    val rupeeDigits = (if (negative) -rupees else rupees).toString()
    val cents = (if (negative) -(paise % 100) else paise % 100).toString().padStart(2, '0')
    val grouped = buildString {
        rupeeDigits.forEachIndexed { index, digit ->
            val digitsAfter = rupeeDigits.length - index
            if (index > 0 && (digitsAfter == 3 || (digitsAfter > 3 && digitsAfter % 2 == 1))) append(',')
            append(digit)
        }
    }
    return "${if (negative) "−" else ""}₹$grouped.$cents"
}

fun todayDate(): String =
    dateFromEpochDay(kotlin.time.Clock.System.now().toEpochMilliseconds() / 86_400_000L)

fun epochDayOffset(offset: Int): String =
    dateFromEpochDay(kotlin.time.Clock.System.now().toEpochMilliseconds() / 86_400_000L + offset)

fun dateFromEpochDay(epochDays: Long): String {
    val z = epochDays + 719468
    val era = if (z >= 0) z / 146097 else (z - 146096) / 146097
    val doe = z - era * 146097
    val yoe = (doe - doe / 1460 + doe / 36524 - doe / 146096) / 365
    var year = yoe + era * 400
    val doy = doe - (365 * yoe + yoe / 4 - yoe / 100)
    val mp = (5 * doy + 2) / 153
    val day = doy - (153 * mp + 2) / 5 + 1
    val month = mp + if (mp < 10) 3 else -9
    if (month <= 2) year++
    return "${year}-${month.toString().padStart(2, '0')}-${day.toString().padStart(2, '0')}"
}

fun dateRange(preset: String): Pair<String, String> {
    val today = todayDate()
    val year = today.substring(0, 4).toInt()
    val month = today.substring(5, 7).toInt()
    fun lastDay(y: Int, m: Int): Int = when (m) {
        2 -> if (y % 4 == 0 && (y % 100 != 0 || y % 400 == 0)) 29 else 28
        4, 6, 9, 11 -> 30
        else -> 31
    }
    return when (preset) {
        "Last Month" -> {
            val m = if (month == 1) 12 else month - 1
            val y = if (month == 1) year - 1 else year
            val mm = m.toString().padStart(2, '0')
            "${y}-${mm}-01" to "${y}-${mm}-${lastDay(y, m).toString().padStart(2, '0')}"
        }
        "Last 3M" -> {
            val total = year * 12 + month - 1 - 2
            val y = total / 12
            val m = total % 12 + 1
            val mm = m.toString().padStart(2, '0')
            "${y}-${mm}-01" to "${today.substring(0, 7)}-${lastDay(year, month).toString().padStart(2, '0')}"
        }
        "This Year" -> "${year}-01-01" to "${year}-12-31"
        "All Time" -> "2000-01-01" to today
        else -> "${today.substring(0, 7)}-01" to "${today.substring(0, 7)}-${lastDay(year, month).toString().padStart(2, '0')}"
    }
}

fun colorFromHex(value: String): Color =
    runCatching { Color(value.removePrefix("#").toLong(16) or 0xFF000000) }.getOrDefault(Ui.accent)

fun Color.toArgbHex(): String {
    fun component(v: Float) = (v * 255).toInt().coerceIn(0, 255).toString(16).padStart(2, '0')
    return "#${component(red)}${component(green)}${component(blue)}".uppercase()
}

fun accountMatchesSms(account: FinanceAccount, candidate: SmsCandidate): Boolean =
    account.name.contains(candidate.bankName, true) ||
        candidate.accountLastFour?.let { account.name.contains(it) } == true

fun suggestedSmsAccount(candidate: SmsCandidate, accounts: List<FinanceAccount>): String =
    accounts.firstOrNull { accountMatchesSms(it, candidate) }?.id ?: accounts.firstOrNull()?.id.orEmpty()

fun suggestedSmsCategory(candidate: SmsCandidate, categories: List<FinanceCategory>): String? {
    val type = if (candidate.isIncome) "income" else "expense"
    val merchant = candidate.merchant.lowercase()
    val keywords = when {
        candidate.isIncome -> listOf("salary", "wage") to listOf("salary", "wage")
        listOf("grocery", "supermarket", "mart", "market", "vegetable").any { it in merchant } ->
            listOf("grocer", "market") to listOf("food & dining", "dining", "food")
        listOf("restaurant", "cafe", "coffee", "food", "swiggy", "zomato").any { it in merchant } ->
            listOf("dining", "food") to listOf("dining", "food")
        listOf("electric", "water", "gas", "internet", "mobile", "utility", "bill").any { it in merchant } ->
            listOf("utilit", "bill") to listOf("utilit", "bill")
        listOf("fuel", "petrol", "diesel", "uber", "ola", "metro", "transit").any { it in merchant } ->
            listOf("transport", "fuel") to listOf("transport", "fuel")
        else -> emptyList<String>() to emptyList()
    }
    val group = categories.filter { it.type == type }
    val terms = if (keywords.first.isNotEmpty()) keywords.first else keywords.second
    return group.firstOrNull { category -> terms.any { term -> category.name.contains(term, true) } }?.id
        ?: group.firstOrNull { it.name.contains("other", true) || it.name.contains("general", true) }?.id
        ?: group.firstOrNull()?.id
}
