package com.numcrunch.tracker.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.numcrunch.tracker.model.FinanceTransaction
import com.numcrunch.tracker.ui.components.FilterChip
import com.numcrunch.tracker.ui.components.Hairline
import com.numcrunch.tracker.ui.components.TransactionRow
import com.numcrunch.tracker.ui.theme.Ui
import com.numcrunch.tracker.util.formatRupees

@Composable
fun TransactionsScreen(
    transactions: List<FinanceTransaction>,
    query: String,
    onQuery: (String) -> Unit,
    selectedType: String,
    onType: (String) -> Unit,
    selectedDate: String,
    onDate: (String) -> Unit,
    income: Long,
    expense: Long,
    onOpen: (FinanceTransaction) -> Unit,
    onDelete: (FinanceTransaction) -> Unit,
) {
    Column(Modifier.fillMaxSize()) {
        Row(
            Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 12.dp).height(44.dp).background(Ui.surface),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Box(Modifier.size(44.dp), contentAlignment = Alignment.Center) { Text("⌕", fontSize = 24.sp, color = Ui.muted) }
            BasicTextField(
                query,
                onQuery,
                Modifier.weight(1f),
                singleLine = true,
                textStyle = TextStyle(fontSize = 13.sp, color = Ui.primary),
                decorationBox = { inner ->
                    if (query.isEmpty()) Text("Search note, category, or account...", fontSize = 13.sp, color = Ui.muted)
                    inner()
                },
            )
        }
        Row(
            Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()).padding(start = 16.dp, top = 10.dp, bottom = 4.dp),
            horizontalArrangement = Arrangement.spacedBy(6.dp),
        ) {
            listOf("This Month", "Last Month", "Last 3M", "This Year", "All Time").forEach { date ->
                FilterChip(date, selectedDate == date) { onDate(date) }
            }
        }
        Row(Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 10.dp).background(Ui.surface)) {
            listOf("ALL", "INCOME", "EXPENSE", "TRANSFER").forEach { type ->
                Column(
                    Modifier.weight(1f)
                        .height(48.dp)
                        .background(if (type == selectedType) Ui.surfaceSubtle else Ui.surface)
                        .clickable { onType(type) },
                    horizontalAlignment = Alignment.CenterHorizontally,
                ) {
                    Box(Modifier.weight(1f).fillMaxWidth(), contentAlignment = Alignment.Center) {
                        Text(
                            type,
                            fontSize = 9.sp,
                            fontWeight = FontWeight.Bold,
                            letterSpacing = .4.sp,
                            color = if (type == selectedType) Ui.primary else Ui.muted,
                            maxLines = 1,
                            softWrap = false,
                        )
                    }
                    if (type == selectedType) Box(Modifier.fillMaxWidth().height(2.dp).background(Ui.accent))
                }
            }
        }
        Row(Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 8.dp), horizontalArrangement = Arrangement.SpaceBetween) {
            Text(
                "${transactions.size} ${if (transactions.size == 1) "TRANSACTION" else "TRANSACTIONS"}",
                fontSize = 10.sp,
                fontWeight = FontWeight.Bold,
                letterSpacing = .8.sp,
                color = Ui.muted,
            )
            Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                if (income > 0) Text("+${formatRupees(income)}", fontSize = 11.sp, fontWeight = FontWeight.Bold, color = Ui.income)
                if (expense > 0) Text("−${formatRupees(expense)}", fontSize = 11.sp, fontWeight = FontWeight.Bold, color = Ui.expense)
            }
        }
        Hairline(Ui.borderLight)
        Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(horizontal = 16.dp)) {
            Column(Modifier.fillMaxWidth().background(Ui.surface)) {
                if (transactions.isEmpty()) {
                    Column(Modifier.fillMaxWidth().padding(40.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                        Text("▤", fontSize = 32.sp, color = Ui.muted)
                        Spacer(Modifier.height(10.dp))
                        Text("No matching transactions", fontSize = 14.sp, fontWeight = FontWeight.Bold, color = Ui.primary)
                        Text("Try adjusting your search query, type filters, or date range.", fontSize = 11.sp, color = Ui.muted)
                    }
                } else {
                    transactions.forEachIndexed { i, tx ->
                        TransactionRow(tx, onClick = { onOpen(tx) }, onDelete = { onDelete(tx) })
                        if (i != transactions.lastIndex) Hairline(Ui.borderLight)
                    }
                }
            }
            Spacer(Modifier.height(32.dp))
        }
    }
}
